import type {
  Catalogo,
  EntradaCotacao,
  MotivoFora,
  ParticipacaoCotada,
  ResultadoFora,
  ResultadoOk,
  TipoVeiculo,
} from "@/lib/motor/tipos";
import { nomeDaUf } from "@/lib/ufs";

/**
 * O retrato de uma cotação (R26): tudo o que a proposta mostra, copiado no
 * momento em que foi gerada. Nomes, serviços e preços ficam como texto e número
 * aqui dentro, sem apontar para as tabelas — se a tabela mudar, o retrato não muda.
 */
export interface Retrato {
  versao: 1;
  status: "ok" | "fora_da_tabela";
  cotado_em: string;
  data_cotacao: string;
  valida_ate: string | null;
  vendedor: { id: string; nome: string; whatsapp: string | null; email: string };
  base: { id: string; nome: string };
  cliente: { nome: string; celular: string; email: string | null };
  veiculo: {
    placa: string | null;
    tipo: TipoVeiculo;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
    valor_fipe_centavos: number;
    uf: string | null;
    uf_nome: string | null;
    fipe_codigo: string | null;
  };
  regional: { id: string; nome: string };
  tabela: { id: string; nome: string; vigente_de: string; vigente_ate: string | null };
  categoria: { id: string; nome: string } | null;
  faixa: { fipe_de_centavos: number; fipe_ate_centavos: number } | null;
  motivo: MotivoFora | null;
  mensagem: string | null;
  teto_centavos: number | null;
  cobre_desde: number | null;
  participacao: ParticipacaoCotada | null;
  cobra_rastreador: boolean;
  cupom_pct: number | null;
  adesao_original_centavos: number | null;
  adesao_final_centavos: number | null;
  plano_escolhido: string | null;
  planos: RetratoPlano[];
}

export interface RetratoPlano {
  plano: string;
  nome: string;
  descricao: string | null;
  selecionado: boolean;
  servicos: string[];
  adicionais: { adicional: string; nome: string; preco_centavos: number; marcado: boolean }[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface ContextoDoRetrato {
  agora: Date;
  vendedor: Retrato["vendedor"];
  cliente: Retrato["cliente"];
  veiculo: { placa: string | null; fipe_codigo: string | null };
}

export function montarRetrato(
  entrada: EntradaCotacao,
  resultado: ResultadoOk | ResultadoFora,
  catalogo: Catalogo,
  contexto: ContextoDoRetrato,
): Retrato {
  const regional = catalogo.regionais.find((r) => r.id === resultado.regional);
  const tabela = catalogo.tabelas.find((t) => t.id === resultado.tabela);
  const base = catalogo.bases.find((b) => b.id === entrada.base);
  const categoria = catalogo.categorias.find((c) => c.id === resultado.categoria);
  const uf = entrada.uf?.trim().toUpperCase() || null;

  const comum = {
    versao: 1 as const,
    cotado_em: contexto.agora.toISOString(),
    data_cotacao: entrada.data,
    vendedor: contexto.vendedor,
    base: { id: entrada.base, nome: base?.nome ?? entrada.base },
    cliente: contexto.cliente,
    veiculo: {
      placa: contexto.veiculo.placa,
      tipo: entrada.tipo,
      marca: entrada.marca,
      modelo: entrada.modelo,
      ano_modelo: entrada.ano_modelo ?? null,
      valor_fipe_centavos: entrada.valor_fipe_centavos,
      uf,
      uf_nome: uf ? nomeDaUf(uf) : null,
      fipe_codigo: contexto.veiculo.fipe_codigo,
    },
    regional: { id: resultado.regional, nome: regional?.nome ?? resultado.regional },
    tabela: {
      id: resultado.tabela,
      nome: tabela?.nome ?? resultado.tabela,
      vigente_de: tabela?.vigente_de ?? "",
      vigente_ate: tabela?.vigente_ate ?? null,
    },
    categoria: categoria ? { id: categoria.id, nome: categoria.nome } : null,
  };

  if (resultado.status === "fora_da_tabela") {
    return {
      ...comum,
      status: "fora_da_tabela",
      valida_ate: null,
      faixa: null,
      motivo: resultado.motivo,
      mensagem: resultado.mensagem,
      teto_centavos: resultado.teto_centavos,
      cobre_desde: resultado.cobre_desde,
      participacao: null,
      cobra_rastreador: false,
      cupom_pct: null,
      adesao_original_centavos: null,
      adesao_final_centavos: null,
      plano_escolhido: null,
      planos: [],
    };
  }

  return {
    ...comum,
    status: "ok",
    valida_ate: resultado.valida_ate,
    faixa: { fipe_de_centavos: resultado.faixa[0], fipe_ate_centavos: resultado.faixa[1] },
    motivo: null,
    mensagem: null,
    teto_centavos: null,
    cobre_desde: null,
    participacao: resultado.participacao,
    cobra_rastreador: resultado.cobra_rastreador,
    cupom_pct: resultado.cupom_pct,
    adesao_original_centavos: resultado.adesao_original_centavos,
    adesao_final_centavos: resultado.adesao_final_centavos,
    plano_escolhido: resultado.planos.find((p) => p.selecionado)?.plano ?? null,
    planos: resultado.planos.map((p) => ({
      plano: p.plano,
      nome: p.nome,
      descricao: p.descricao,
      selecionado: p.selecionado,
      servicos: p.servicos.map((s) => s.texto),
      adicionais: p.adicionais.map((a) => ({
        adicional: a.adicional,
        nome: a.nome,
        preco_centavos: a.preco_centavos,
        marcado: a.marcado,
      })),
      mensalidade_original_centavos: p.mensalidade_original_centavos,
      adicionais_centavos: p.adicionais_centavos,
      cupom_pct: p.cupom_pct,
      mensalidade_final_centavos: p.mensalidade_final_centavos,
      adesao_original_centavos: p.adesao_original_centavos,
      adesao_final_centavos: p.adesao_final_centavos,
    })),
  };
}
