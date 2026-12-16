"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { comoAdmin, emLista, inteiro, lista, texto, textoOuNulo } from "@/lib/configuracao";
import { identificador } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";
import { TIPOS_VEICULO, type TipoVeiculo } from "@/lib/motor/tipos";

const tipoValido = (v: string): TipoVeiculo => (TIPOS_VEICULO.includes(v as TipoVeiculo) ? (v as TipoVeiculo) : "carro");

export async function criarPlano(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome do plano.");
  const id = identificador(nome);
  const { error } = await db.from("planos").insert({
    id,
    nome,
    descricao: textoOuNulo(dados, "descricao"),
    tipo_veiculo: tipoValido(texto(dados, "tipo_veiculo")),
    ordem: inteiro(dados, "ordem") ?? 100,
  });
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/planos");
  redirect(`/configuracao/planos/${id}`);
}

export async function salvarPlano(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome do plano.");
  const regionais = lista(dados, "regionais");

  const { error } = await db
    .from("planos")
    .update({
      nome,
      descricao: textoOuNulo(dados, "descricao"),
      tipo_veiculo: tipoValido(texto(dados, "tipo_veiculo")),
      ordem: inteiro(dados, "ordem") ?? 100,
    })
    .eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));

  if (regionais.length) {
    const { error: e1 } = await db
      .from("plano_regionais")
      .upsert(regionais.map((regional_id) => ({ plano_id: id, regional_id })), {
        onConflict: "plano_id,regional_id",
      });
    if (e1) return falhou(mensagemDoBanco(e1));
  }
  let apagar = db.from("plano_regionais").delete().eq("plano_id", id);
  if (regionais.length) apagar = apagar.not("regional_id", "in", emLista(regionais));
  const { error: e2 } = await apagar;
  if (e2) return falhou(mensagemDoBanco(e2));

  revalidatePath("/configuracao/planos");
  revalidatePath(`/configuracao/planos/${id}`);
  return deuCerto("Plano salvo.");
}

export async function apagarPlano(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("planos").delete().eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/planos");
  redirect("/configuracao/planos");
}

const esquemaComposicao = z.object({
  servicos: z
    .array(z.object({ servico: z.string().min(1).max(80), detalhe: z.string().max(200).nullish() }))
    .max(200),
  adicionais: z
    .array(z.object({ adicional: z.string().min(1).max(80), preco_centavos: z.number().int().min(0).max(100_000_000) }))
    .max(100),
});

/** Grava o que o plano inclui numa regional: serviços (na ordem) e adicionais com preço. */
export async function salvarComposicao(
  planoId: string,
  regionalId: string,
  composicao: unknown,
): Promise<{ erro?: string; ok?: string }> {
  const { db } = await comoAdmin();
  const lida = esquemaComposicao.safeParse(composicao);
  if (!lida.success) return { erro: "Composição em formato inválido." };
  const { servicos, adicionais } = lida.data;

  const idsServicos = servicos.map((s) => s.servico);
  const idsAdicionais = adicionais.map((a) => a.adicional);
  if (new Set(idsServicos).size !== idsServicos.length) return { erro: "Há serviço repetido na lista." };
  if (new Set(idsAdicionais).size !== idsAdicionais.length) return { erro: "Há adicional repetido na lista." };

  if (servicos.length) {
    const { error } = await db.from("plano_servicos").upsert(
      servicos.map((s, posicao) => ({
        plano_id: planoId,
        regional_id: regionalId,
        servico_id: s.servico,
        detalhe: s.detalhe?.trim() || null,
        posicao,
      })),
      { onConflict: "plano_id,regional_id,servico_id" },
    );
    if (error) return { erro: mensagemDoBanco(error) };
  }
  let apagarServicos = db.from("plano_servicos").delete().eq("plano_id", planoId).eq("regional_id", regionalId);
  if (servicos.length) apagarServicos = apagarServicos.not("servico_id", "in", emLista(idsServicos));
  const { error: e1 } = await apagarServicos;
  if (e1) return { erro: mensagemDoBanco(e1) };

  if (adicionais.length) {
    const { error } = await db.from("plano_adicionais").upsert(
      adicionais.map((a, posicao) => ({
        plano_id: planoId,
        regional_id: regionalId,
        adicional_id: a.adicional,
        preco_centavos: a.preco_centavos,
        posicao,
      })),
      { onConflict: "plano_id,regional_id,adicional_id" },
    );
    if (error) return { erro: mensagemDoBanco(error) };
  }
  let apagarAdicionais = db.from("plano_adicionais").delete().eq("plano_id", planoId).eq("regional_id", regionalId);
  if (adicionais.length) apagarAdicionais = apagarAdicionais.not("adicional_id", "in", emLista(idsAdicionais));
  const { error: e2 } = await apagarAdicionais;
  if (e2) return { erro: mensagemDoBanco(e2) };

  revalidatePath(`/configuracao/planos/${planoId}`);
  const quantos = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  return {
    ok: `Composição salva: ${quantos(servicos.length, "serviço", "serviços")} e ${quantos(adicionais.length, "adicional", "adicionais")}.`,
  };
}
