import "server-only";
import type { TipoVeiculo } from "@/lib/motor/tipos";
import { centavosDeTexto } from "@/lib/formatos";

// API pública da tabela FIPE (sem chave, com limite de uso). As respostas ficam
// em cache no servidor por um dia para gastar o mínimo do limite.
const BASE = "https://fipe.parallelum.com.br/api/v2";
const TIPO_NA_API: Record<TipoVeiculo, string> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};

export interface OpcaoFipe {
  codigo: string;
  nome: string;
}

export interface VeiculoFipe {
  marca: string;
  modelo: string;
  ano_modelo: number | null;
  valor_fipe_centavos: number | null;
  combustivel: string | null;
  codigo_fipe: string | null;
  referencia: string | null;
}

export class FipeIndisponivel extends Error {}

const soCodigo = (v: string) => /^[A-Za-z0-9-]{1,20}$/.test(v);

async function buscar<T>(caminho: string): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new FipeIndisponivel("A tabela FIPE não respondeu.");
  }
  if (resposta.status === 429) throw new FipeIndisponivel("A tabela FIPE atingiu o limite de consultas.");
  if (!resposta.ok) throw new FipeIndisponivel("A tabela FIPE não respondeu.");
  return (await resposta.json()) as T;
}

type Item = { code: string; name: string };
const opcoes = (itens: Item[]): OpcaoFipe[] => itens.map((i) => ({ codigo: String(i.code), nome: i.name }));

export async function marcasFipe(tipo: TipoVeiculo) {
  return opcoes(await buscar<Item[]>(`/${TIPO_NA_API[tipo]}/brands`));
}

export async function modelosFipe(tipo: TipoVeiculo, marca: string) {
  if (!soCodigo(marca)) throw new FipeIndisponivel("Marca inválida.");
  return opcoes(await buscar<Item[]>(`/${TIPO_NA_API[tipo]}/brands/${marca}/models`));
}

export async function anosFipe(tipo: TipoVeiculo, marca: string, modelo: string) {
  if (!soCodigo(marca) || !soCodigo(modelo)) throw new FipeIndisponivel("Modelo inválido.");
  return opcoes(await buscar<Item[]>(`/${TIPO_NA_API[tipo]}/brands/${marca}/models/${modelo}/years`));
}

export async function veiculoFipe(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
  ano: string,
): Promise<VeiculoFipe> {
  if (!soCodigo(marca) || !soCodigo(modelo) || !soCodigo(ano)) throw new FipeIndisponivel("Ano inválido.");
  const v = await buscar<{
    brand?: string;
    model?: string;
    modelYear?: number;
    price?: string;
    fuel?: string;
    codeFipe?: string;
    referenceMonth?: string;
  }>(`/${TIPO_NA_API[tipo]}/brands/${marca}/models/${modelo}/years/${ano}`);
  return {
    marca: v.brand ?? "",
    modelo: v.model ?? "",
    // A FIPE usa 32000 para "zero km": nesse caso o ano fica para quem vende informar.
    ano_modelo: v.modelYear && v.modelYear < 3000 ? v.modelYear : null,
    valor_fipe_centavos: centavosDeTexto(v.price),
    combustivel: v.fuel ?? null,
    codigo_fipe: v.codeFipe ?? null,
    referencia: v.referenceMonth ?? null,
  };
}
