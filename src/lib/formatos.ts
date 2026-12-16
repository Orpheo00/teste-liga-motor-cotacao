import { reais } from "./motor/dinheiro";

export { reais };

export const apenasDigitos = (texto: string | null | undefined) => (texto ?? "").replace(/\D/g, "");

/** "R$ 77.829,00", "77.829,00" ou "7782900" digitado como máscara -> centavos. */
export function centavosDeTexto(texto: string | null | undefined): number | null {
  const digitos = apenasDigitos(texto);
  if (!digitos) return null;
  const valor = Number(digitos);
  return Number.isSafeInteger(valor) ? valor : null;
}

/** 7782900 -> "77.829,00" (sem o R$), para campos de digitação. */
export function centavosParaCampo(centavos: number | null | undefined): string {
  if (centavos == null) return "";
  return reais(centavos).replace("R$ ", "");
}

/** "2026-12-21" -> "21/12/2026". */
export function dataBr(data: string | null | undefined): string {
  if (!data) return "";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Data e hora de um instante, no horário de São Paulo. */
export function dataHoraBr(instante: string | Date | null | undefined): string {
  if (!instante) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instante));
}

/** 11999990001 -> "(11) 99999-0001". */
export function celularBr(celular: string | null | undefined): string {
  const d = apenasDigitos(celular).replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return celular ?? "";
}

/** Link do WhatsApp para um celular brasileiro, com a mensagem já escrita. */
export function linkWhatsApp(celular: string | null | undefined, mensagem?: string): string | null {
  let d = apenasDigitos(celular);
  if (d.length < 10) return null;
  if (!d.startsWith("55") || d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ""}`;
}

/** Número da cotação como aparece na proposta: 000123. */
export const numeroCotacao = (numero: number | string) => String(numero).padStart(6, "0");

/** "ABC1D23" ou "ABC-1234", sempre em maiúscula. */
export const placaBr = (placa: string | null | undefined) =>
  (placa ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);

/** 700 bps -> "7%"; 750 -> "7,5%". */
export function percentualDeBps(bps: number): string {
  const inteiro = Math.trunc(bps / 100);
  const fracao = bps % 100;
  return fracao ? `${inteiro},${String(fracao).padStart(2, "0").replace(/0$/, "")}%` : `${inteiro}%`;
}

/** Transforma um nome em identificador: "Carro reserva: +15 dias" -> "carro_reserva_15_dias". */
export function identificador(nome: string, separador: "_" | "-" = "_"): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separador)
    .replace(new RegExp(`^\\${separador}+|\\${separador}+$`, "g"), "")
    .slice(0, 60);
}

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ehUuid = (v: string) => UUID.test(v);
