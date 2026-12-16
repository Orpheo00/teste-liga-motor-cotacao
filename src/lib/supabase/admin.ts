import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseChaveDeServico, supabaseUrl } from "./env";

/**
 * Cliente com a chave de serviço: ignora o RLS. Só roda no servidor e só é
 * usado onde o navegador não pode gravar: cotações (o preço é do servidor) e
 * cadastro de usuários. Quem chama confere a sessão antes.
 */
export function criarClienteAdmin() {
  return createClient(supabaseUrl(), supabaseChaveDeServico(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
