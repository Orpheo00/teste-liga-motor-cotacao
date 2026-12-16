"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { montarRetrato } from "@/lib/cotacao/retrato";
import { contextoDaCotacao, prepararCotacao, type ContextoDaCotacao } from "@/lib/cotacao/servico";
import { mensagemDoBanco } from "@/lib/formulario";
import type { Resultado } from "@/lib/motor/tipos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// Cotação: calcular a prévia, gerar o retrato e registrar o envio da proposta.

export type Previa =
  | { ok: false; erro: string }
  | {
      ok: true;
      data: string;
      base: string;
      resultado: Resultado;
      contexto: ContextoDaCotacao;
    };

/** Calcula sem gravar: é o que a tela de cotação mostra a cada ajuste. */
export async function calcularCotacao(negociacaoId: string, ajustes: unknown): Promise<Previa> {
  const preparada = await prepararCotacao(negociacaoId, ajustes);
  if (!preparada) return { ok: false, erro: "Negociação não encontrada." };
  const { entrada, catalogo, resultado } = preparada;
  return {
    ok: true,
    data: entrada.data,
    base: entrada.base,
    resultado,
    contexto: contextoDaCotacao(catalogo, entrada, resultado),
  };
}

/**
 * Gera a cotação: recalcula no servidor e grava o retrato, que não muda mais (R26).
 * Veículo fora da tabela também é gravado, sem planos, com o motivo.
 */
export async function gerarCotacao(negociacaoId: string, ajustes: unknown): Promise<{ erro: string }> {
  const preparada = await prepararCotacao(negociacaoId, ajustes);
  if (!preparada) return { erro: "Negociação não encontrada." };
  const { sessao, negociacao, entrada, catalogo, resultado } = preparada;
  if (resultado.status === "erro") return { erro: resultado.mensagem };

  const retrato = montarRetrato(entrada, resultado, catalogo, {
    agora: new Date(),
    vendedor: {
      id: sessao.perfil.id,
      nome: sessao.perfil.nome,
      whatsapp: sessao.perfil.whatsapp,
      email: sessao.perfil.email,
    },
    cliente: {
      nome: negociacao.cliente_nome,
      celular: negociacao.cliente_celular,
      email: negociacao.cliente_email,
    },
    veiculo: { placa: negociacao.veiculo_placa, fipe_codigo: negociacao.fipe_codigo },
  });

  const escolhido = retrato.planos.find((p) => p.selecionado) ?? null;

  // Só o servidor grava cotação: o navegador não tem permissão de escrita nessa tabela.
  const admin = criarClienteAdmin();
  const { data: cotacao, error } = await admin
    .from("cotacoes")
    .insert({
      negociacao_id: negociacao.id,
      status: resultado.status,
      motivo: resultado.status === "fora_da_tabela" ? resultado.motivo : null,
      data_cotacao: entrada.data,
      valida_ate: retrato.valida_ate,
      criada_por: sessao.perfil.id,
      plano_escolhido: escolhido?.plano ?? null,
      plano_escolhido_nome: escolhido?.nome ?? null,
      mensalidade_final_centavos: escolhido?.mensalidade_final_centavos ?? null,
      adesao_final_centavos: retrato.adesao_final_centavos,
      participacao_centavos: retrato.participacao?.valor_centavos ?? null,
      entrada,
      retrato,
    })
    .select("id, numero")
    .single();
  if (error || !cotacao) return { erro: mensagemDoBanco(error) };

  const db = await criarClienteServidor();
  const avanca = negociacao.etapa === "novo_lead";
  if (avanca) await db.from("negociacoes").update({ etapa: "cotacao" }).eq("id", negociacao.id);
  await db.from("negociacao_eventos").insert({
    negociacao_id: negociacao.id,
    tipo: "cotacao_gerada",
    descricao:
      resultado.status === "ok"
        ? `Cotação nº ${cotacao.numero} gerada`
        : `Cotação nº ${cotacao.numero}: fora da tabela (${resultado.mensagem})`,
    de_etapa: avanca ? "novo_lead" : null,
    para_etapa: avanca ? "cotacao" : null,
    cotacao_id: cotacao.id,
    usuario_id: sessao.perfil.id,
  });

  revalidatePath("/");
  revalidatePath("/negociacoes");
  revalidatePath("/cotacoes");
  redirect(`/negociacoes/${negociacao.id}?cotacao=${cotacao.numero}`);
}

/** O vendedor mandou a proposta ao cliente: marca o envio e avança o funil. */
export async function registrarEnvio(cotacaoId: string): Promise<{ erro?: string }> {
  const sessao = await exigirSessao();
  const db = await criarClienteServidor();
  const { data: cotacao } = await db
    .from("cotacoes")
    .select("id, numero, negociacao_id, status")
    .eq("id", cotacaoId)
    .maybeSingle();
  if (!cotacao || cotacao.status !== "ok") return { erro: "Cotação não encontrada." };

  const { data: negociacao } = await db
    .from("negociacoes")
    .select("id, etapa")
    .eq("id", cotacao.negociacao_id)
    .maybeSingle();
  if (!negociacao) return { erro: "Negociação não encontrada." };

  const avanca = negociacao.etapa === "novo_lead" || negociacao.etapa === "cotacao";
  const { error } = await db
    .from("negociacoes")
    .update({
      proposta_enviada_em: new Date().toISOString(),
      ...(avanca ? { etapa: "em_negociacao" } : {}),
    })
    .eq("id", negociacao.id);
  if (error) return { erro: mensagemDoBanco(error) };

  await db.from("negociacao_eventos").insert({
    negociacao_id: negociacao.id,
    tipo: "proposta_enviada",
    descricao: `Proposta nº ${cotacao.numero} enviada ao cliente`,
    de_etapa: avanca ? negociacao.etapa : null,
    para_etapa: avanca ? "em_negociacao" : null,
    cotacao_id: cotacao.id,
    usuario_id: sessao.perfil.id,
  });

  revalidatePath("/");
  revalidatePath("/negociacoes");
  revalidatePath(`/negociacoes/${negociacao.id}`);
  return {};
}
