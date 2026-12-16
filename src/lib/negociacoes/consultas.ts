import "server-only";
import { exigirSessao } from "@/lib/auth";
import { ehUuid } from "@/lib/formatos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Negociacao } from "./tipos";

export { ehUuid };

/** A negociação, se for de quem está logado (o RLS decide). */
export async function buscarNegociacao(id: string): Promise<Negociacao | null> {
  if (!ehUuid(id)) return null;
  const db = await criarClienteServidor();
  const { data } = await db.from("negociacoes").select("*").eq("id", id).maybeSingle();
  return (data as Negociacao | null) ?? null;
}

/** Bases para o administrador escolher; para o vendedor, nada (a base é a dele). */
export async function basesParaEscolher(): Promise<{ id: string; nome: string }[] | undefined> {
  const sessao = await exigirSessao();
  if (!sessao.admin) return undefined;
  const db = await criarClienteServidor();
  const { data } = await db.from("bases").select("id, nome").order("nome");
  return data ?? [];
}
