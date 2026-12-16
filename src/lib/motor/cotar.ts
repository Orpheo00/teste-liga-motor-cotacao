import { aplicarCupom, percentualBps } from "./arredondar";
import { dataValida, somarDias } from "./datas";
import { localizarCategoria, localizarRegional, localizarTabela } from "./localizar";
import {
  CUPONS_VALIDOS,
  DIAS_DE_VALIDADE,
  TIPOS_VEICULO,
  type AdicionalCotado,
  type Catalogo,
  type CodigoErro,
  type EntradaCotacao,
  type MotivoFora,
  type ParticipacaoCotada,
  type PlanoCotado,
  type Resultado,
  type ResultadoErro,
  type ResultadoFora,
  type ServicoCotado,
} from "./tipos";

/** R$ 1.234,56 a partir de centavos, sem passar por número com vírgula. */
export function reais(centavos: number): string {
  const texto = String(Math.abs(Math.trunc(centavos))).padStart(3, "0");
  const inteiro = texto.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${centavos < 0 ? "-" : ""}R$ ${inteiro},${texto.slice(-2)}`;
}

const erro = (codigo: CodigoErro, mensagem: string): ResultadoErro => ({
  status: "erro",
  erro: codigo,
  mensagem,
});

const inteiroNaoNegativo = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** Confere o formato da entrada antes de qualquer regra de negócio. */
function validarEntrada(e: EntradaCotacao): string | null {
  if (!e || typeof e !== "object") return "Entrada vazia.";
  if (!dataValida(e.data)) return "Data da cotação inválida (use AAAA-MM-DD).";
  if (typeof e.base !== "string" || !e.base) return "Informe a base.";
  if (!TIPOS_VEICULO.includes(e.tipo)) return "Tipo de veículo inválido (carro, moto ou caminhao).";
  if (!inteiroNaoNegativo(e.valor_fipe_centavos)) {
    return "Valor FIPE inválido: informe um valor inteiro em centavos.";
  }
  if (e.ano_modelo != null && !Number.isInteger(e.ano_modelo)) return "Ano do modelo inválido.";
  if (e.cupom_pct != null && !(CUPONS_VALIDOS as readonly number[]).includes(e.cupom_pct)) {
    return "Cupom inválido: os descontos aceitos são 5%, 10% ou 15%.";
  }
  for (const valor of Object.values(e.adesoes ?? {})) {
    if (!inteiroNaoNegativo(valor)) return "Adesão combinada inválida: use um valor de zero para cima.";
  }
  for (const lista of Object.values(e.adicionais ?? {})) {
    if (!Array.isArray(lista)) return "Adicionais inválidos.";
  }
  return null;
}

/**
 * O motor de cotações. Função pura: recebe a entrada e o catálogo e devolve
 * erro, fora da tabela ou ok. As regras (R1 a R25) estão em docs/playbook.md.
 */
export function cotar(entrada: EntradaCotacao, catalogo: Catalogo): Resultado {
  const invalida = validarEntrada(entrada);
  if (invalida) return erro("entrada_invalida", invalida);

  // R1 a R3 — regional
  const local = localizarRegional(catalogo, entrada);
  if (!local.ok) return erro(local.falha.erro, local.falha.mensagem);
  const { regional } = local;

  // R4 — tabela vigente
  const tabela = localizarTabela(catalogo, regional, entrada.data);
  if (!tabela) {
    return erro(
      "sem_tabela_vigente",
      `Não há tabela de preços vigente para a regional ${regional.nome} nessa data.`,
    );
  }

  const fora = (
    motivo: MotivoFora,
    mensagem: string,
    extra: Partial<Pick<ResultadoFora, "categoria" | "teto_centavos" | "cobre_desde">> = {},
  ): ResultadoFora => ({
    status: "fora_da_tabela",
    regional: regional.id,
    tabela: tabela.id,
    categoria: null,
    motivo,
    mensagem,
    teto_centavos: null,
    cobre_desde: null,
    ...extra,
  });

  // R5 a R8 — categoria
  const achado = localizarCategoria(catalogo, tabela, entrada);
  if (!achado.achou) return fora("nao_coberto", "Sem plano disponível para esse veículo");
  const { categoria, marca } = achado;

  // R9 — ano mínimo da marca na categoria (sem ano informado, não confere)
  if (marca?.ano_minimo != null && entrada.ano_modelo != null && entrada.ano_modelo < marca.ano_minimo) {
    return fora(
      "ano_nao_coberto",
      `Ano não coberto: ${marca.marca} tem cobertura a partir de ${marca.ano_minimo}`,
      { categoria: categoria.id, cobre_desde: marca.ano_minimo },
    );
  }

  // R10 e R11 — faixa e teto
  const faixas = tabela.faixas.filter((f) => f.categoria === categoria.id);
  if (faixas.length === 0) {
    return fora("sem_faixa", `Sem faixa de preço para ${categoria.nome} nessa tabela`, {
      categoria: categoria.id,
    });
  }
  const valor = entrada.valor_fipe_centavos;
  const teto = Math.max(...faixas.map((f) => f.fipe_ate_centavos));
  if (valor > teto) {
    return fora("acima_do_teto", `Valor FIPE acima do teto de ${reais(teto)}`, {
      categoria: categoria.id,
      teto_centavos: teto,
    });
  }
  const faixa = faixas.find((f) => f.fipe_de_centavos <= valor && valor <= f.fipe_ate_centavos);
  if (!faixa) {
    return fora("sem_faixa", `Sem faixa de preço para ${reais(valor)} em ${categoria.nome}`, {
      categoria: categoria.id,
    });
  }

  // R12 e R13 — planos com mensalidade na faixa e que atendem a regional
  const planos = catalogo.planos
    .filter((p) => faixa.mensalidades[p.id] != null && p.regionais.includes(regional.id))
    .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
  if (planos.length === 0) {
    return erro("sem_plano_na_faixa", "Nenhum plano tem preço nessa faixa de valor.");
  }
  const escolhido = entrada.plano || null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) {
    return erro("plano_indisponivel", "O plano escolhido não está disponível para esse veículo.");
  }

  // R14 — adesão de tabela, a mesma para todos os planos
  const adesaoTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  // R15 e R17 — participação, uma só para a cotação
  const participacao: ParticipacaoCotada =
    faixa.participacao.tipo === "fixa"
      ? { tipo: "fixa", bps: null, valor_centavos: faixa.participacao.centavos }
      : {
          tipo: "percentual",
          bps: faixa.participacao.bps,
          valor_centavos: percentualBps(valor, faixa.participacao.bps),
        };

  const cupom = entrada.cupom_pct ?? null;
  const servicosPorId = new Map(catalogo.servicos.map((s) => [s.id, s]));
  const adicionaisPorId = new Map(catalogo.adicionais.map((a) => [a.id, a]));

  const cotados: PlanoCotado[] = [];
  for (const plano of planos) {
    const composicao = plano.composicao[regional.id] ?? { servicos: [], adicionais: [] };

    // R18 — serviços do plano naquela regional, na ordem da lista
    const servicos: ServicoCotado[] = composicao.servicos.map((item) => {
      const servico = servicosPorId.get(item.servico);
      const nome = servico?.nome ?? item.servico;
      const detalhe = item.detalhe?.trim() || null;
      return {
        servico: item.servico,
        nome,
        detalhe,
        descricao: servico?.descricao ?? null,
        texto: detalhe ? `${nome} — ${detalhe}` : nome,
      };
    });

    // R19 — só os adicionais da composição, com o preço que está ali.
    // Marcar um que não é oferecido é ignorado.
    const pedidos = new Set(entrada.adicionais?.[plano.id] ?? []);
    const adicionais: AdicionalCotado[] = composicao.adicionais.map((item) => ({
      adicional: item.adicional,
      nome: adicionaisPorId.get(item.adicional)?.nome ?? item.adicional,
      preco_centavos: item.preco_centavos,
      marcado: pedidos.has(item.adicional),
    }));
    const marcados = adicionais.filter((a) => a.marcado);

    // R21 — adicionais que se excluem não vão juntos (vale nos dois sentidos)
    for (const a of marcados) {
      const conflitos = adicionaisPorId.get(a.adicional)?.conflita_com ?? [];
      const outro = marcados.find((b) => b.adicional !== a.adicional && conflitos.includes(b.adicional));
      if (outro) {
        return erro(
          "adicionais_conflitantes",
          `"${a.nome}" e "${outro.nome}" não podem ir juntos no plano ${plano.nome}.`,
        );
      }
    }

    // R20, R22 e R24 — mensalidade: tabela + adicionais, menos cupom
    const original = faixa.mensalidades[plano.id];
    const somaAdicionais = marcados.reduce((soma, a) => soma + a.preco_centavos, 0);
    const comAdicionais = original + somaAdicionais;
    const final = cupom ? aplicarCupom(comAdicionais, cupom) : comAdicionais;

    // R23 — adesão combinada, plano a plano
    const combinada = entrada.adesoes?.[plano.id];

    cotados.push({
      plano: plano.id,
      nome: plano.nome,
      descricao: plano.descricao ?? null,
      selecionado: plano.id === escolhido,
      servicos,
      qtd_servicos: servicos.length,
      adicionais,
      adicionais_marcados: marcados.map((a) => a.adicional),
      mensalidade_original_centavos: original,
      adicionais_centavos: somaAdicionais,
      cupom_pct: cupom,
      mensalidade_final_centavos: final,
      adesao_original_centavos: adesaoTabela,
      adesao_final_centavos: combinada ?? adesaoTabela,
    });
  }

  const selecionado = cotados.find((p) => p.selecionado);

  return {
    status: "ok",
    regional: regional.id,
    tabela: tabela.id,
    categoria: categoria.id,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    cobra_rastreador: faixa.cobra_rastreador, // R16
    cupom_pct: cupom,
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: selecionado ? selecionado.adesao_final_centavos : adesaoTabela,
    planos: cotados,
    valida_ate: somarDias(entrada.data, DIAS_DE_VALIDADE), // R25
  };
}
