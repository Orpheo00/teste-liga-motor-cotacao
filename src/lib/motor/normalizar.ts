/**
 * R7 — normaliza marca e modelo antes de comparar: tira acento, passa para
 * maiúscula e apaga tudo que não for letra ou número.
 * "VW - VolksWagen" -> "VWVOLKSWAGEN"; "Toro Freedom 2.0 16V" -> "TOROFREEDOM2016V".
 */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}
