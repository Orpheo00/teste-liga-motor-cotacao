import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseChavePublica, supabaseUrl } from "./env";

/**
 * Cliente sem sessão, com a chave pública: é o que um visitante anônimo teria.
 * Só consegue chamar a função `proposta_publica`.
 */
export function criarClientePublico() {
  return createClient(supabaseUrl(), supabaseChavePublica(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
