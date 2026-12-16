import "server-only";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { LIMITE_DE_TENTATIVAS, MINUTOS_DE_ESPERA, minutosAteLiberar } from "./regras";

// A contagem fica no banco (tabela `tentativas_de_login`), e só o servidor mexe
// nela. Se a contagem falhar (banco fora do ar, por exemplo), a entrada segue
// sem o limite em vez de trancar todo mundo do lado de fora; o erro vai para o
// registro do servidor.

function registrarErro(onde: string, erro: unknown) {
  console.error(`[limite de login] ${onde}:`, erro instanceof Error ? erro.message : erro);
}

/** Minutos que o e-mail ainda fica bloqueado; 0 se pode tentar. */
export async function bloqueioAtual(email: string): Promise<number> {
  try {
    const { data, error } = await criarClienteAdmin()
      .from("tentativas_de_login")
      .select("bloqueado_ate")
      .eq("email", email)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return minutosAteLiberar(data?.bloqueado_ate);
  } catch (erro) {
    registrarErro("consulta", erro);
    return 0;
  }
}

/** Soma uma senha errada. Devolve as falhas contadas e, se bloqueou agora, por quantos minutos. */
export async function registrarFalha(email: string): Promise<{ falhas: number; minutos: number } | null> {
  try {
    const { data, error } = await criarClienteAdmin().rpc("registrar_falha_de_login", {
      p_email: email,
      p_limite: LIMITE_DE_TENTATIVAS,
      p_minutos: MINUTOS_DE_ESPERA,
    });
    if (error) throw new Error(error.message);
    return { falhas: Number(data?.falhas ?? 0), minutos: minutosAteLiberar(data?.bloqueado_ate) };
  } catch (erro) {
    registrarErro("registro da falha", erro);
    return null;
  }
}

/** Entrou com a senha certa: a contagem zera. */
export async function limparTentativas(email: string): Promise<void> {
  try {
    const { error } = await criarClienteAdmin().from("tentativas_de_login").delete().eq("email", email);
    if (error) throw new Error(error.message);
  } catch (erro) {
    registrarErro("limpeza", erro);
  }
}
