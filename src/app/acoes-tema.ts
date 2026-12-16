"use server";

import { cookies } from "next/headers";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { COOKIE_DO_TEMA, OPCOES_DO_COOKIE_DO_TEMA, temaValido } from "@/lib/tema";

/**
 * Guarda a escolha de modo claro ou escuro: no cookie deste navegador e, se
 * houver alguém logado, no cadastro da pessoa. Na proposta pública (sem login)
 * só o cookie é gravado.
 */
export async function salvarTema(tema: string): Promise<void> {
  if (!temaValido(tema)) return;

  (await cookies()).set(COOKIE_DO_TEMA, tema, OPCOES_DO_COOKIE_DO_TEMA);

  if (!supabaseConfigurado()) return;
  const db = await criarClienteServidor();
  const { data } = await db.auth.getUser();
  if (data.user && data.user.user_metadata?.tema !== tema) {
    await db.auth.updateUser({ data: { tema } });
  }
}
