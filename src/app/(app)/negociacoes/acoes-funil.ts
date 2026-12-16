"use server";

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/auth";
import { mensagemDoBanco } from "@/lib/formulario";
import { ETAPAS_ABERTAS, ehEtapa, etapaPorId, type Etapa } from "@/lib/negociacoes/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// Funil: mover a negociação entre as etapas.

export async function moverEtapa(
  negociacaoId: string,
  para: string,
  motivo?: string | null,
): Promise<{ erro?: string }> {
  const sessao = await exigirSessao();
  if (!ehEtapa(para)) return { erro: "Etapa inválida." };
  const motivoLimpo = (motivo ?? "").trim().slice(0, 300);
  if (para === "perdida" && motivoLimpo.length < 3) {
    return { erro: "Diga por que a negociação foi perdida." };
  }

  const db = await criarClienteServidor();
  const { data: atual } = await db.from("negociacoes").select("id, etapa").eq("id", negociacaoId).maybeSingle();
  if (!atual) return { erro: "Negociação não encontrada." };
  const de = atual.etapa as Etapa;
  if (de === para) return {};

  const { error } = await db
    .from("negociacoes")
    .update({ etapa: para, motivo_perda: para === "perdida" ? motivoLimpo : null })
    .eq("id", negociacaoId);
  if (error) return { erro: mensagemDoBanco(error) };

  await db.from("negociacao_eventos").insert({
    negociacao_id: negociacaoId,
    tipo: "etapa_alterada",
    descricao:
      `De ${etapaPorId(de).nome} para ${etapaPorId(para).nome}` +
      (para === "perdida" ? `: ${motivoLimpo}` : "") +
      (!ETAPAS_ABERTAS.includes(de) && ETAPAS_ABERTAS.includes(para) ? " (reaberta)" : ""),
    de_etapa: de,
    para_etapa: para,
    usuario_id: sessao.perfil.id,
  });

  revalidatePath("/");
  revalidatePath("/negociacoes");
  revalidatePath(`/negociacoes/${negociacaoId}`);
  return {};
}
