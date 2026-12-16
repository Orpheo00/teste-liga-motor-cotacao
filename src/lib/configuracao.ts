import "server-only";
import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/** Toda ação da Configuração começa aqui: confere que é administrador. */
export async function comoAdmin() {
  const sessao = await exigirAdmin();
  const db = await criarClienteServidor();
  return { sessao, db };
}

export const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();
export const textoOuNulo = (dados: FormData, campo: string) => texto(dados, campo) || null;
export const lista = (dados: FormData, campo: string) =>
  dados.getAll(campo).filter((v): v is string => typeof v === "string" && v !== "");

/** Inteiro não negativo (centavos, ordem…) ou null se o campo veio vazio ou inválido. */
export function inteiro(dados: FormData, campo: string): number | null {
  const v = texto(dados, campo);
  if (!/^\d{1,12}$/.test(v)) return null;
  return Number(v);
}

/** Lista para o filtro `in` da API: ("a","b"). */
export const emLista = (ids: string[]) => `(${ids.map((id) => `"${id.replace(/"/g, "")}"`).join(",")})`;
