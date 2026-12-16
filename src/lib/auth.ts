import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "./supabase/servidor";

export type Papel = "admin" | "vendedor";

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  papel: Papel;
  base_id: string | null;
  ativo: boolean;
}

export interface Sessao {
  perfil: Perfil;
  admin: boolean;
}

/** Quem está logado, conferido no servidor de autenticação. Uma leitura por pedido. */
export const obterSessao = cache(async (): Promise<Sessao | null> => {
  const db = await criarClienteServidor();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;

  const { data: perfil } = await db
    .from("perfis")
    .select("id, nome, email, whatsapp, papel, base_id, ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil || !perfil.ativo) return null;

  return { perfil: perfil as Perfil, admin: perfil.papel === "admin" };
});

/** Para páginas e ações de quem vende ou administra. */
export async function exigirSessao(): Promise<Sessao> {
  const sessao = await obterSessao();
  if (!sessao) redirect("/login");
  return sessao;
}

/** Para a Configuração: só administrador. */
export async function exigirAdmin(): Promise<Sessao> {
  const sessao = await exigirSessao();
  if (!sessao.admin) redirect("/?aviso=sem-permissao");
  return sessao;
}
