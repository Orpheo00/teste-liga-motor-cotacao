/** R$ 1.234,56 a partir de centavos, sem passar por número com vírgula. */
export function reais(centavos: number): string {
  const texto = String(Math.abs(Math.trunc(centavos))).padStart(3, "0");
  const inteiro = texto.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${centavos < 0 ? "-" : ""}R$ ${inteiro},${texto.slice(-2)}`;
}
