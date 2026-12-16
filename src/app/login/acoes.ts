"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { falhou, type EstadoForm } from "@/lib/formulario";
import { avisoDeBloqueio, avisoDeSenhaErrada } from "@/lib/login/regras";
import { bloqueioAtual, limparTentativas, registrarFalha } from "@/lib/login/tentativas";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { COOKIE_DO_TEMA, OPCOES_DO_COOKIE_DO_TEMA, temaValido } from "@/lib/tema";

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
  if (email.length > 254) return falhou(avisoDeSenhaErrada(null));

  // Depois de 5 senhas erradas o e-mail espera 10 minutos; nesse tempo nem a senha certa entra.
  const espera = await bloqueioAtual(email);
  if (espera > 0) return falhou(avisoDeBloqueio(espera));

  const db = await criarClienteServidor();
  const { data, error } = await db.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) {
    // Só senha (ou e-mail) errado conta como tentativa; falha de rede ou do serviço, não.
    if (error && error.code !== "invalid_credentials") {
      return falhou("Não foi possível entrar agora. Tente de novo em instantes.");
    }
    const falha = await registrarFalha(email);
    if (falha && falha.minutos > 0) return falhou(avisoDeBloqueio(falha.minutos));
    return falhou(avisoDeSenhaErrada(falha ? falha.falhas : null));
  }
  await limparTentativas(email);

  const { data: perfil } = await db
    .from("perfis")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil?.ativo) {
    await db.auth.signOut();
    return falhou("Seu acesso está desativado. Fale com o administrador.");
  }

  // A escolha de modo claro ou escuro acompanha a pessoa em qualquer navegador.
  const tema = data.user.user_metadata?.tema;
  if (temaValido(tema)) (await cookies()).set(COOKIE_DO_TEMA, tema, OPCOES_DO_COOKIE_DO_TEMA);

  redirect(destinoSeguro(dados.get("voltar")));
}

export async function sair() {
  const db = await criarClienteServidor();
  await db.auth.signOut();
  redirect("/login");
}
