// Modo claro e escuro.
//
// A escolha fica em dois lugares:
// - no cookie `tema`, que o servidor lê para já entregar a página na cor certa
//   (sem piscar no carregamento);
// - no cadastro do usuário (user_metadata do Supabase Auth), para a escolha
//   acompanhar a pessoa em outro navegador ou aparelho: no login, o cookie é
//   refeito a partir dela.

export type Tema = "claro" | "escuro";

export const COOKIE_DO_TEMA = "tema";
export const TEMA_PADRAO: Tema = "claro";

export const temaValido = (valor: unknown): valor is Tema => valor === "claro" || valor === "escuro";

export const OPCOES_DO_COOKIE_DO_TEMA = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
} as const;
