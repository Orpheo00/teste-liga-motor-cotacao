// Tipos do motor de cotações.
// O catálogo tem o mesmo formato do dados.json: nos testes ele vem do arquivo,
// em produção é montado a partir do banco (src/lib/catalogo).

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export const TIPOS_VEICULO: TipoVeiculo[] = ["carro", "moto", "caminhao"];
export const CUPONS_VALIDOS = [5, 10, 15] as const;
export const DIAS_DE_VALIDADE = 7;

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  publico?: string | null;
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  desempate: number;
}

export interface Servico {
  id: string;
  nome: string;
  tipo: string;
  descricao?: string | null;
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

export interface ItemServico {
  servico: string;
  detalhe?: string | null;
}

export interface ItemAdicional {
  adicional: string;
  preco_centavos: number;
}

export interface Composicao {
  servicos: ItemServico[];
  adicionais: ItemAdicional[];
}

export interface Plano {
  id: string;
  nome: string;
  descricao?: string | null;
  tipo_veiculo: TipoVeiculo;
  ordem: number;
  regionais: string[];
  composicao: Record<string, Composicao>;
}

export type RegraParticipacao =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: RegraParticipacao;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number>;
}

export interface Tabela {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  faixas: Faixa[];
}

export interface MarcaLista {
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

/** Lista de veículos de uma tabela: categoria -> marcas. */
export type ListaVeiculos = Record<string, MarcaLista[]>;

export interface Catalogo {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: Tabela[];
  listas_de_veiculos: Record<string, ListaVeiculos>;
}

// ---------------------------------------------------------------------------
// Entrada

export interface EntradaCotacao {
  /** Dia da cotação, AAAA-MM-DD. */
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  plano?: string | null;
  /** Adicionais marcados, por plano. */
  adicionais?: Record<string, string[]> | null;
  /** Adesão combinada com o cliente, por plano, em centavos. */
  adesoes?: Record<string, number> | null;
  cupom_pct?: number | null;
}

// ---------------------------------------------------------------------------
// Resultado

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoFora = "nao_coberto" | "ano_nao_coberto" | "sem_faixa" | "acima_do_teto";

export interface ResultadoErro {
  status: "erro";
  erro: CodigoErro;
  mensagem: string;
}

export interface ResultadoFora {
  status: "fora_da_tabela";
  regional: string;
  tabela: string;
  categoria: string | null;
  motivo: MotivoFora;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
}

export interface ParticipacaoCotada {
  tipo: "fixa" | "percentual";
  bps: number | null;
  valor_centavos: number;
}

export interface ServicoCotado {
  servico: string;
  nome: string;
  detalhe: string | null;
  descricao: string | null;
  /** Como aparece para o cliente: nome e, se houver, " — detalhe". */
  texto: string;
}

export interface AdicionalCotado {
  adicional: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string | null;
  selecionado: boolean;
  servicos: ServicoCotado[];
  qtd_servicos: number;
  adicionais: AdicionalCotado[];
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface ResultadoOk {
  status: "ok";
  regional: string;
  tabela: string;
  categoria: string;
  faixa: [number, number];
  participacao: ParticipacaoCotada;
  cobra_rastreador: boolean;
  cupom_pct: number | null;
  /** Adesão de tabela (R14). */
  adesao_original_centavos: number;
  /** Adesão da cotação: a do plano escolhido; sem plano escolhido, a de tabela (R23). */
  adesao_final_centavos: number;
  planos: PlanoCotado[];
  valida_ate: string;
}

export type Resultado = ResultadoErro | ResultadoFora | ResultadoOk;
