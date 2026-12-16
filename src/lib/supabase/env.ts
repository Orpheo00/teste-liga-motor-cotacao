// Variáveis de ambiente do Supabase. As chaves ficam no .env.local (fora do Git)
// e, em produção, nas variáveis de ambiente da Vercel.

function exigir(nome: string, valor: string | undefined): string {
  if (!valor) {
    throw new Error(
      `Falta a variável de ambiente ${nome}. Copie o .env.example para .env.local e preencha.`,
    );
  }
  return valor;
}

export const supabaseUrl = () => exigir("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);

/** Chave pública: pode ir para o navegador, o acesso é limitado pelo RLS. */
export const supabaseChavePublica = () =>
  exigir("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Chave de serviço: só no servidor. Não tem prefixo NEXT_PUBLIC_ de propósito. */
export const supabaseChaveDeServico = () =>
  exigir("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY);

export const supabaseConfigurado = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
