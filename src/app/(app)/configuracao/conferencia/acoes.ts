"use server";

import { carregarCatalogo } from "@/lib/catalogo/carregar";
import { comoAdmin } from "@/lib/configuracao";
import { cotar } from "@/lib/motor";
import type { EntradaCotacao } from "@/lib/motor/tipos";

/** Roda o motor com uma entrada escrita em JSON, contra a configuração do banco. */
export async function simularCotacao(json: string): Promise<{ erro?: string; resultado?: unknown }> {
  const { db } = await comoAdmin();
  if (json.length > 20_000) return { erro: "Entrada grande demais." };

  let entrada: unknown;
  try {
    entrada = JSON.parse(json);
  } catch {
    return { erro: "O texto não é um JSON válido. Confira vírgulas e aspas." };
  }
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
    return { erro: "A entrada precisa ser um objeto JSON, como o campo \"entrada\" dos casos." };
  }

  const marca = (entrada as { marca?: unknown }).marca;
  try {
    const catalogo = await carregarCatalogo(db, typeof marca === "string" ? [marca] : []);
    return { resultado: cotar(entrada as EntradaCotacao, catalogo) };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Não foi possível calcular." };
  }
}
