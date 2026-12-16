import type { Retrato } from "@/lib/cotacao/retrato";
import type { TipoVeiculo } from "@/lib/motor/tipos";

export type Etapa = "novo_lead" | "cotacao" | "em_negociacao" | "venda" | "perdida";

export const ETAPAS: { id: Etapa; nome: string; tom: "neutro" | "azul" | "ambar" | "verde" | "vermelho"; dica: string }[] = [
  { id: "novo_lead", nome: "Novo lead", tom: "neutro", dica: "Cliente cadastrado, ainda sem cotação" },
  { id: "cotacao", nome: "Cotação", tom: "azul", dica: "Cotação gerada, proposta ainda não enviada" },
  { id: "em_negociacao", nome: "Em negociação", tom: "ambar", dica: "Proposta enviada ao cliente" },
  { id: "venda", nome: "Venda", tom: "verde", dica: "Cliente fechou" },
  { id: "perdida", nome: "Perdida", tom: "vermelho", dica: "Não vai fechar" },
];

export const ETAPAS_ABERTAS: Etapa[] = ["novo_lead", "cotacao", "em_negociacao"];
export const etapaPorId = (id: string) => ETAPAS.find((e) => e.id === id) ?? ETAPAS[0];
export const ehEtapa = (v: unknown): v is Etapa => ETAPAS.some((e) => e.id === v);

export const NOMES_DE_TIPO: Record<TipoVeiculo, string> = {
  carro: "Carro",
  moto: "Moto",
  caminhao: "Caminhão",
};

export interface Negociacao {
  id: string;
  numero: number;
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string | null;
  veiculo_placa: string | null;
  veiculo_tipo: TipoVeiculo;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano: number | null;
  valor_fipe_centavos: number;
  uf: string | null;
  fipe_codigo: string | null;
  fipe_referencia: string | null;
  etapa: Etapa;
  motivo_perda: string | null;
  vendedor_id: string;
  base_id: string;
  proposta_enviada_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface Cotacao {
  id: string;
  numero: number;
  token: string;
  negociacao_id: string;
  status: "ok" | "fora_da_tabela";
  motivo: string | null;
  data_cotacao: string;
  valida_ate: string | null;
  criada_em: string;
  criada_por: string;
  plano_escolhido: string | null;
  plano_escolhido_nome: string | null;
  mensalidade_final_centavos: number | null;
  adesao_final_centavos: number | null;
  participacao_centavos: number | null;
  retrato: Retrato;
}

export interface Evento {
  id: number;
  tipo: "criada" | "editada" | "cotacao_gerada" | "proposta_enviada" | "etapa_alterada";
  descricao: string | null;
  de_etapa: string | null;
  para_etapa: string | null;
  criado_em: string;
}

/** "Hyundai Creta Attitude 1.6 2018". */
export const descricaoDoVeiculo = (n: Pick<Negociacao, "veiculo_marca" | "veiculo_modelo" | "veiculo_ano">) =>
  [n.veiculo_marca, n.veiculo_modelo, n.veiculo_ano].filter(Boolean).join(" ");
