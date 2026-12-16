"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/auth";
import { apenasDigitos, placaBr } from "@/lib/formatos";
import { falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";
import { TIPOS_VEICULO } from "@/lib/motor/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UFS } from "@/lib/ufs";

// Cadastro da negociação: cliente e veículo.

// Campo ausente também vira nulo: o vendedor não recebe o campo "base" no formulário.
const vazioParaNulo = (v: unknown) => (v == null || (typeof v === "string" && v.trim() === "") ? null : v);

const esquemaNegociacao = z.object({
  cliente_nome: z.string().trim().min(2, "Informe o nome do cliente.").max(120),
  cliente_celular: z
    .string()
    .transform(apenasDigitos)
    .refine((v) => v.length === 10 || v.length === 11, "Informe o celular com DDD."),
  cliente_email: z.preprocess(vazioParaNulo, z.email("E-mail inválido.").max(160).nullable()),
  veiculo_placa: z.preprocess(
    (v) => (typeof v === "string" ? placaBr(v) || null : null),
    z.string().length(7, "A placa tem 7 caracteres.").nullable(),
  ),
  veiculo_tipo: z.enum(TIPOS_VEICULO as [string, ...string[]], "Escolha o tipo do veículo."),
  veiculo_marca: z.string().trim().min(1, "Informe a marca.").max(80),
  veiculo_modelo: z.string().trim().min(1, "Informe o modelo.").max(160),
  veiculo_ano: z.preprocess(
    vazioParaNulo,
    z.coerce.number().int().min(1900, "Ano inválido.").max(2100, "Ano inválido.").nullable(),
  ),
  valor_fipe_centavos: z.coerce
    .number("Informe o valor FIPE.")
    .int()
    .positive("Informe o valor FIPE.")
    .max(100_000_000_00),
  uf: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : null),
    z
      .string()
      .refine((v) => UFS.some((u) => u.sigla === v), "Estado inválido.")
      .nullable(),
  ),
  fipe_codigo: z.preprocess(vazioParaNulo, z.string().max(20).nullable()),
  fipe_referencia: z.preprocess(vazioParaNulo, z.string().max(40).nullable()),
  base_id: z.preprocess(vazioParaNulo, z.string().max(80).nullable()),
});

function lerNegociacao(dados: FormData) {
  const bruto = Object.fromEntries(
    [...dados.entries()].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const lido = esquemaNegociacao.safeParse(bruto);
  if (!lido.success) return { erro: lido.error.issues[0]?.message ?? "Confira os dados." } as const;
  return { valores: lido.data } as const;
}

export async function criarNegociacao(_estado: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const sessao = await exigirSessao();
  const lido = lerNegociacao(dados);
  if ("erro" in lido) return falhou(lido.erro!);
  const { base_id: baseEscolhida, ...valores } = lido.valores;

  const base_id = sessao.admin && baseEscolhida ? baseEscolhida : sessao.perfil.base_id;
  if (!base_id) {
    return falhou("Seu usuário não está ligado a nenhuma base. Peça ao administrador para definir.");
  }

  const db = await criarClienteServidor();
  const { data, error } = await db
    .from("negociacoes")
    .insert({ ...valores, base_id, vendedor_id: sessao.perfil.id })
    .select("id")
    .single();
  if (error || !data) return falhou(mensagemDoBanco(error));

  await db.from("negociacao_eventos").insert({
    negociacao_id: data.id,
    tipo: "criada",
    descricao: "Negociação criada",
    para_etapa: "novo_lead",
    usuario_id: sessao.perfil.id,
  });

  revalidatePath("/negociacoes");
  redirect(`/negociacoes/${data.id}/cotar`);
}

export async function atualizarNegociacao(
  id: string,
  _estado: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  const sessao = await exigirSessao();
  const lido = lerNegociacao(dados);
  if ("erro" in lido) return falhou(lido.erro!);
  const { base_id: baseEscolhida, ...valores } = lido.valores;

  const db = await criarClienteServidor();
  const { data, error } = await db
    .from("negociacoes")
    .update({ ...valores, ...(sessao.admin && baseEscolhida ? { base_id: baseEscolhida } : {}) })
    .eq("id", id)
    .select("id");
  if (error) return falhou(mensagemDoBanco(error));
  if (!data?.length) return falhou("Negociação não encontrada.");

  await db.from("negociacao_eventos").insert({
    negociacao_id: id,
    tipo: "editada",
    descricao: "Dados do cliente ou do veículo alterados",
    usuario_id: sessao.perfil.id,
  });

  revalidatePath("/negociacoes");
  revalidatePath(`/negociacoes/${id}`);
  redirect(dados.get("depois") === "cotar" ? `/negociacoes/${id}/cotar` : `/negociacoes/${id}`);
}
