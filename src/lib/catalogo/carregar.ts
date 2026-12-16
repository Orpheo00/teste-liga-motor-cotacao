import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizar } from "@/lib/motor/normalizar";
import type { Catalogo, Faixa, ListaVeiculos, Plano, TipoVeiculo } from "@/lib/motor/tipos";

type Linha = Record<string, unknown>;

/** Lê uma tabela inteira, de mil em mil linhas (o limite da API por pedido). */
export async function lerTudo<T = Linha>(
  db: SupabaseClient,
  tabela: string,
  colunas: string,
  ordem: string[],
): Promise<T[]> {
  const porVez = 1000;
  const linhas: T[] = [];
  for (let de = 0; ; de += porVez) {
    let consulta = db.from(tabela).select(colunas).range(de, de + porVez - 1);
    for (const coluna of ordem) consulta = consulta.order(coluna);
    const { data, error } = await consulta;
    if (error) throw new Error(`Erro ao ler ${tabela}: ${error.message}`);
    linhas.push(...((data ?? []) as T[]));
    if (!data || data.length < porVez) break;
  }
  return linhas;
}

/**
 * Monta o catálogo que o motor consome, lendo a configuração do banco.
 * Das listas de veículos vêm só as marcas pedidas: é o que a cotação precisa.
 */
export async function carregarCatalogo(db: SupabaseClient, marcas: string[] = []): Promise<Catalogo> {
  const marcasNorm = [...new Set(marcas.map(normalizar).filter(Boolean))];

  const [
    regionais,
    ufs,
    bases,
    baseRegionais,
    categorias,
    servicos,
    adicionais,
    conflitos,
    planos,
    planoRegionais,
    planoServicos,
    planoAdicionais,
    tabelas,
    faixas,
    mensalidades,
    listaMarcas,
  ] = await Promise.all([
    lerTudo<{ id: string; nome: string }>(db, "regionais", "id, nome", ["id"]),
    lerTudo<{ uf: string; regional_id: string }>(db, "regional_ufs", "uf, regional_id", ["uf"]),
    lerTudo<{ id: string; nome: string; publico: string }>(db, "bases", "id, nome, publico", ["id"]),
    lerTudo<{ base_id: string; regional_id: string }>(db, "base_regionais", "base_id, regional_id", [
      "base_id",
      "regional_id",
    ]),
    lerTudo<{ id: string; nome: string; tipo_veiculo: TipoVeiculo; desempate: number }>(
      db,
      "categorias",
      "id, nome, tipo_veiculo, desempate",
      ["id"],
    ),
    lerTudo<{ id: string; nome: string; tipo: string; descricao: string | null }>(
      db,
      "servicos",
      "id, nome, tipo, descricao",
      ["id"],
    ),
    lerTudo<{ id: string; nome: string; preco_centavos: number }>(db, "adicionais", "id, nome, preco_centavos", [
      "id",
    ]),
    lerTudo<{ adicional_id: string; conflita_com_id: string }>(
      db,
      "adicional_conflitos",
      "adicional_id, conflita_com_id",
      ["adicional_id", "conflita_com_id"],
    ),
    lerTudo<{ id: string; nome: string; descricao: string | null; tipo_veiculo: TipoVeiculo; ordem: number }>(
      db,
      "planos",
      "id, nome, descricao, tipo_veiculo, ordem",
      ["id"],
    ),
    lerTudo<{ plano_id: string; regional_id: string }>(db, "plano_regionais", "plano_id, regional_id", [
      "plano_id",
      "regional_id",
    ]),
    lerTudo<{ plano_id: string; regional_id: string; servico_id: string; detalhe: string | null }>(
      db,
      "plano_servicos",
      "plano_id, regional_id, servico_id, detalhe, posicao",
      ["plano_id", "regional_id", "posicao", "servico_id"],
    ),
    lerTudo<{ plano_id: string; regional_id: string; adicional_id: string; preco_centavos: number }>(
      db,
      "plano_adicionais",
      "plano_id, regional_id, adicional_id, preco_centavos, posicao",
      ["plano_id", "regional_id", "posicao", "adicional_id"],
    ),
    lerTudo<{
      id: string;
      regional_id: string;
      nome: string;
      vigente_de: string;
      vigente_ate: string | null;
      adesao_padrao_centavos: number;
      lista_id: string;
    }>(db, "tabelas", "id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id", ["id"]),
    lerTudo<{
      id: number;
      tabela_id: string;
      categoria_id: string;
      fipe_de_centavos: number;
      fipe_ate_centavos: number;
      adesao_centavos: number | null;
      participacao_tipo: "fixa" | "percentual";
      participacao_centavos: number | null;
      participacao_bps: number | null;
      cobra_rastreador: boolean;
    }>(
      db,
      "faixas",
      "id, tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador",
      ["tabela_id", "categoria_id", "fipe_de_centavos", "id"],
    ),
    lerTudo<{ faixa_id: number; plano_id: string; centavos: number }>(
      db,
      "faixa_mensalidades",
      "faixa_id, plano_id, centavos",
      ["faixa_id", "plano_id"],
    ),
    marcasNorm.length === 0
      ? Promise.resolve([])
      : db
          .from("lista_marcas")
          .select("lista_id, categoria_id, marca, ano_minimo, versoes, familias")
          .in("marca_norm", marcasNorm)
          .order("id")
          .then(({ data, error }) => {
            if (error) throw new Error(`Erro ao ler lista_marcas: ${error.message}`);
            return data ?? [];
          }),
  ]);

  const mensalidadesPorFaixa = new Map<number, Record<string, number>>();
  for (const m of mensalidades) {
    const atual = mensalidadesPorFaixa.get(m.faixa_id) ?? {};
    atual[m.plano_id] = m.centavos;
    mensalidadesPorFaixa.set(m.faixa_id, atual);
  }

  const faixasPorTabela = new Map<string, Faixa[]>();
  for (const f of faixas) {
    const lista = faixasPorTabela.get(f.tabela_id) ?? [];
    lista.push({
      categoria: f.categoria_id,
      fipe_de_centavos: Number(f.fipe_de_centavos),
      fipe_ate_centavos: Number(f.fipe_ate_centavos),
      adesao_centavos: f.adesao_centavos,
      participacao:
        f.participacao_tipo === "fixa"
          ? { tipo: "fixa", centavos: f.participacao_centavos ?? 0 }
          : { tipo: "percentual", bps: f.participacao_bps ?? 0 },
      cobra_rastreador: f.cobra_rastreador,
      mensalidades: mensalidadesPorFaixa.get(f.id) ?? {},
    });
    faixasPorTabela.set(f.tabela_id, lista);
  }

  const listas: Record<string, ListaVeiculos> = {};
  for (const m of listaMarcas) {
    const lista = (listas[m.lista_id] ??= {});
    (lista[m.categoria_id] ??= []).push({
      marca: m.marca,
      ano_minimo: m.ano_minimo,
      versoes: m.versoes ?? [],
      familias: m.familias ?? [],
    });
  }

  const planosMontados: Plano[] = planos.map((p) => {
    const composicao: Plano["composicao"] = {};
    for (const s of planoServicos) {
      if (s.plano_id !== p.id) continue;
      (composicao[s.regional_id] ??= { servicos: [], adicionais: [] }).servicos.push({
        servico: s.servico_id,
        detalhe: s.detalhe,
      });
    }
    for (const a of planoAdicionais) {
      if (a.plano_id !== p.id) continue;
      (composicao[a.regional_id] ??= { servicos: [], adicionais: [] }).adicionais.push({
        adicional: a.adicional_id,
        preco_centavos: a.preco_centavos,
      });
    }
    return {
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
      regionais: planoRegionais.filter((r) => r.plano_id === p.id).map((r) => r.regional_id),
      composicao,
    };
  });

  return {
    regionais: regionais.map((r) => ({
      id: r.id,
      nome: r.nome,
      ufs: ufs.filter((u) => u.regional_id === r.id).map((u) => u.uf),
    })),
    bases: bases.map((b) => ({
      id: b.id,
      nome: b.nome,
      publico: b.publico,
      regionais: baseRegionais.filter((r) => r.base_id === b.id).map((r) => r.regional_id),
    })),
    categorias,
    servicos,
    adicionais: adicionais.map((a) => ({
      ...a,
      conflita_com: conflitos.filter((c) => c.adicional_id === a.id).map((c) => c.conflita_com_id),
    })),
    planos: planosMontados,
    tabelas: tabelas.map((t) => ({
      id: t.id,
      regional: t.regional_id,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_id,
      faixas: faixasPorTabela.get(t.id) ?? [],
    })),
    listas_de_veiculos: listas,
  };
}
