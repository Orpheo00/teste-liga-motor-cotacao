import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseChavePublica, supabaseUrl } from "./env";

/**
 * Cliente do Supabase com a sessão de quem está logado (cookies).
 * Tudo o que passa por ele respeita o RLS do banco.
 */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl(), supabaseChavePublica(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) cookieStore.set(name, value, options);
        } catch {
          // Em Server Component não dá para gravar cookie; o proxy renova a sessão.
        }
      },
    },
  });
}
