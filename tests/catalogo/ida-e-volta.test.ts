import { beforeAll, describe, expect, it } from "vitest";
import { carregarCatalogo } from "@/lib/catalogo/carregar";
import { conferir } from "@/lib/cotacao/conferir";
import { cotar } from "@/lib/motor";
import type { Catalogo, EntradaCotacao } from "@/lib/motor";
import dados from "../../data/dados.json";
import { importarConfiguracao, type DadosDoTeste } from "../../scripts/importar";
import { criarBancoDeMentira } from "../apoio/banco-de-mentira";
import { casos, catalogo as doArquivo } from "../motor/apoio";

// Em produção o motor não lê o dados.json: lê o banco. Este teste importa o
// arquivo num banco em memória, remonta o catálogo como o app faz e exige o
// mesmo resultado, ao centavo, que o catálogo do arquivo dá.

let doBanco: Catalogo;
let tabelasDoBanco: Map<string, Record<string, unknown>[]>;

const todasAsMarcas = [
  ...new Set(
    Object.values(doArquivo.listas_de_veiculos).flatMap((lista) =>
      Object.values(lista).flatMap((marcas) => marcas.map((m) => m.marca)),
    ),
  ),
];

beforeAll(async () => {
  const { db, tabelas } = criarBancoDeMentira();
  await importarConfiguracao(db, dados as unknown as DadosDoTeste, () => {});
  // Importar duas vezes não pode duplicar nada.
  await importarConfiguracao(db, dados as unknown as DadosDoTeste, () => {});
  doBanco = await carregarCatalogo(db, todasAsMarcas);
  tabelasDoBanco = tabelas;
});

/** Um veículo de cada marca de cada categoria, no meio e nas pontas de cada faixa. */
function entradasDeVarredura(): EntradaCotacao[] {
  const entradas: EntradaCotacao[] = [];
  for (const tabela of doArquivo.tabelas) {
    const regional = doArquivo.regionais.find((r) => r.id === tabela.regional);
    const lista = doArquivo.listas_de_veiculos[tabela.lista_de_veiculos];
    if (!regional || !lista) continue;
    for (const categoria of doArquivo.categorias) {
      const marcas = lista[categoria.id] ?? [];
      const faixas = tabela.faixas.filter((f) => f.categoria === categoria.id);
      const valores = faixas.flatMap((f) => [
        f.fipe_de_centavos,
        Math.floor((f.fipe_de_centavos + f.fipe_ate_centavos) / 2),
        f.fipe_ate_centavos,
      ]);
      valores.push((faixas.at(-1)?.fipe_ate_centavos ?? 0) + 1);
      marcas.forEach((marca, i) => {
        const modelo = marca.versoes[0] ?? `${marca.familias[0] ?? "X"} 1.0`;
        entradas.push({
          data: tabela.vigente_de,
          base: doArquivo.bases[0].id,
          uf: regional.ufs[0],
          tipo: categoria.tipo_veiculo,
          marca: marca.marca,
          modelo,
          ano_modelo: marca.ano_minimo ?? 2020,
          valor_fipe_centavos: valores[i % valores.length],
          cupom_pct: ([undefined, 5, 10, 15] as const)[i % 4],
        });
      });
    }
  }
  return entradas;
}

describe("catálogo: do dados.json para o banco e de volta", () => {
  it("grava a quantidade certa de cada coisa, sem duplicar ao importar de novo", () => {
    const quantos = (tabela: string) => tabelasDoBanco.get(tabela)?.length ?? 0;
    expect(quantos("regionais")).toBe(doArquivo.regionais.length);
    expect(quantos("bases")).toBe(doArquivo.bases.length);
    expect(quantos("planos")).toBe(doArquivo.planos.length);
    expect(quantos("tabelas")).toBe(doArquivo.tabelas.length);
    expect(quantos("faixas")).toBe(doArquivo.tabelas.reduce((n, t) => n + t.faixas.length, 0));
    expect(quantos("casos_de_conferencia")).toBe(casos.length);
  });

  it("os 10 casos de conferência batem com o catálogo lido do banco", () => {
    for (const caso of casos) {
      expect(conferir(cotar(caso.entrada, doBanco), caso.esperado), caso.id).toEqual([]);
    }
  });

  it("uma varredura de veículos dá o mesmo resultado com o arquivo e com o banco", () => {
    const entradas = entradasDeVarredura();
    expect(entradas.length).toBeGreaterThan(400);
    const cotadas = { ok: 0, fora: 0, erro: 0 };
    for (const entrada of entradas) {
      const esperado = cotar(entrada, doArquivo);
      expect(cotar(entrada, doBanco), JSON.stringify(entrada)).toEqual(esperado);
      cotadas[esperado.status === "ok" ? "ok" : esperado.status === "erro" ? "erro" : "fora"]++;
    }
    // A varredura só vale se passar pelos caminhos que importam.
    expect(cotadas.ok).toBeGreaterThan(200);
    expect(cotadas.fora).toBeGreaterThan(0);
  });

  it("a ordem dos serviços e dos adicionais de cada plano é a do arquivo", () => {
    for (const plano of doArquivo.planos) {
      const lido = doBanco.planos.find((p) => p.id === plano.id);
      expect(lido?.composicao, plano.id).toEqual(
        Object.fromEntries(
          Object.entries(plano.composicao).map(([regional, c]) => [
            regional,
            {
              servicos: c.servicos.map((s) => ({ servico: s.servico, detalhe: s.detalhe ?? null })),
              adicionais: c.adicionais.map((a) => ({ adicional: a.adicional, preco_centavos: a.preco_centavos })),
            },
          ]),
        ),
      );
    }
  });
});
