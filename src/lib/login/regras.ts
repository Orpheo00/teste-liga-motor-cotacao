// Regras do limite de tentativas de entrada. Sem banco nem tela, para testar.

/** Senhas erradas seguidas até bloquear. */
export const LIMITE_DE_TENTATIVAS = 5;
/** Quanto tempo o e-mail fica bloqueado, e depois de quanto tempo as falhas deixam de contar. */
export const MINUTOS_DE_ESPERA = 10;

/** Minutos que faltam para o bloqueio acabar; 0 se não há bloqueio. */
export function minutosAteLiberar(bloqueadoAte: string | null | undefined, agora: Date = new Date()): number {
  if (!bloqueadoAte) return 0;
  const falta = new Date(bloqueadoAte).getTime() - agora.getTime();
  return falta > 0 ? Math.ceil(falta / 60_000) : 0;
}

export function avisoDeBloqueio(minutos: number): string {
  const espera = minutos === 1 ? "1 minuto" : `${minutos} minutos`;
  return `Muitas tentativas com a senha errada. Por segurança, espere ${espera} para tentar de novo.`;
}

/** Aviso de senha errada, com quantas tentativas ainda restam (quando se sabe). */
export function avisoDeSenhaErrada(falhas: number | null): string {
  const base = "E-mail ou senha incorretos.";
  if (falhas === null) return base;
  const restam = LIMITE_DE_TENTATIVAS - falhas;
  if (restam <= 0) return base;
  return restam === 1
    ? `${base} Resta 1 tentativa antes de uma pausa de ${MINUTOS_DE_ESPERA} minutos.`
    : `${base} Restam ${restam} tentativas.`;
}
