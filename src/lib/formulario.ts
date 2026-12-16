/** O que uma ação de formulário devolve para a tela. */
export interface EstadoForm {
  erro?: string;
  ok?: string;
  /** Muda a cada resposta, para a tela saber que chegou uma nova. */
  carimbo?: number;
}

export const falhou = (erro: string): EstadoForm => ({ erro, carimbo: Date.now() });
export const deuCerto = (ok = "Salvo."): EstadoForm => ({ ok, carimbo: Date.now() });

export type AcaoDeFormulario = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

/** Erros do banco em linguagem de gente. */
export function mensagemDoBanco(error: { code?: string; message: string } | null | undefined): string {
  if (!error) return "Não foi possível salvar.";
  if (error.code === "23505") return "Já existe um cadastro com esse identificador.";
  if (error.code === "23503") return "Esse item está em uso em outro cadastro e não pode ser apagado.";
  if (error.code === "23514") return "Algum valor está fora do permitido.";
  if (error.code === "42501") return "Você não tem permissão para fazer isso.";
  return `Não foi possível salvar: ${error.message}`;
}
