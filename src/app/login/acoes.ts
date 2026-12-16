"use server";

import { redirect } from "next/navigation";
import { falhou, type EstadoForm } from "@/lib/formulario";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/** Só aceita voltar para um caminho interno do app. */
function destinoSeguro(voltar: FormDataEntryValue | null): string {
  const caminho = typeof voltar === "string" ? voltar : "";
  return caminho.startsWith("/") && !caminho.startsWith("//") && !caminho.startsWith("/login")
    ? caminho
    : "/";
}

export async function entrar(_estado: EstadoForm, dados: FormData): Promise<EstadoForm> {
  if (!supabaseConfigurado()) {
    return falhou("O banco de dados ainda não foi configurado neste ambiente.");
  }
  const email = String(dados.get("email") ?? "").trim().toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  if (!email || !senha) return falhou("Informe o e-mail e a senha.");

  const db = await criarClienteServidor();
  const { data, error } = await db.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) return falhou("E-mail ou senha incorretos.");

  const { data: perfil } = await db
    .from("perfis")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil?.ativo) {
    await db.auth.signOut();
    return falhou("Seu acesso está desativado. Fale com o administrador.");
  }

  redirect(destinoSeguro(dados.get("voltar")));
}

export async function sair() {
  const db = await criarClienteServidor();
  await db.auth.signOut();
  redirect("/login");
}
