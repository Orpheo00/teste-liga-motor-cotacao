import dados from "../../data/dados.json";
import type { Catalogo, EntradaCotacao } from "@/lib/motor";

export const catalogo = dados as unknown as Catalogo;

export interface CasoDeConferencia {
  id: string;
  titulo: string;
  regras: string[];
  entrada: EntradaCotacao;
  esperado: Record<string, unknown>;
}

export const casos = dados.casos_de_conferencia.casos as unknown as CasoDeConferencia[];

/** Cópia do catálogo para o teste poder mexer nas tabelas sem afetar os outros. */
export function copiaDoCatalogo(): Catalogo {
  return structuredClone(catalogo);
}

/** Uma entrada que cota normalmente: Hyundai Creta em SP (caso P01). */
export function entradaBase(mudancas: Partial<EntradaCotacao> = {}): EntradaCotacao {
  return {
    data: "2026-12-14",
    base: "ligados-internos",
    uf: "SP",
    tipo: "carro",
    marca: "Hyundai",
    modelo: "Creta Attitude 1.6 16V Flex Aut.",
    ano_modelo: 2018,
    valor_fipe_centavos: 7782900,
    ...mudancas,
  };
}
