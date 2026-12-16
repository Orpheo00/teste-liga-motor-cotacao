/**
 * R17 — divisão com arredondamento de meio centavo para cima, só com inteiros.
 * Nenhum número com vírgula entra na conta: 1.806,105 -> 1.806,11.
 */
export function dividirMeioParaCima(numerador: number, denominador: number): number {
  if (!Number.isSafeInteger(numerador) || !Number.isSafeInteger(denominador) || denominador <= 0) {
    throw new Error("dividirMeioParaCima espera inteiros e denominador positivo");
  }
  const n = 2 * numerador + denominador;
  const d = 2 * denominador;
  const resto = ((n % d) + d) % d;
  return (n - resto) / d;
}

/** R15 — bps centésimos de por cento do valor: valor × bps ÷ 10.000. */
export function percentualBps(valorCentavos: number, bps: number): number {
  return dividirMeioParaCima(valorCentavos * bps, 10_000);
}

/** R22 — valor com desconto de cupom: valor × (100 − cupom) ÷ 100. */
export function aplicarCupom(valorCentavos: number, cupomPct: number): number {
  return dividirMeioParaCima(valorCentavos * (100 - cupomPct), 100);
}
