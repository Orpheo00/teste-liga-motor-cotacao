/**
 * A carga do dados.json no banco, separada do seed para poder ser testada:
 * recebe o cliente do banco e os dados, não lê .env nem arquivo.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizar } from "../src/lib/motor/normalizar";
import type { Catalogo } from "../src/lib/motor/tipos";

type Linha = Record<string, unknown>;

type Avisar = (mensagem: string) => void;

async function inserir(db: SupabaseClient, avisar: Avisar, tabela: string, linhas: Linha[], porVez = 500) {
  for (let i = 0; i < linhas.length; i += porVez) {
    const { error } = await db.from(tabela).insert(linhas.slice(i, i + porVez));
    if (error) throw new Error(`${tabela}: ${error.message}`);
  }
  avisar(`  ${tabela}: ${linhas.length}`);
}

async function gravarCom(db: SupabaseClient, avisar: Avisar, tabela: string, linhas: Linha[], chavePrimaria: string) {
  const { error } = await db.from(tabela).upsert(linhas, { onConflict: chavePrimaria });
  if (error) throw new Error(`${tabela}: ${error.message}`);
  avisar(`  ${tabela}: ${linhas.length}`);
}

async function esvaziar(db: SupabaseClient, tabela: string, coluna: string) {
  const { error } = await db.from(tabela).delete().not(coluna, "is", null);
  if (error) throw new Error(`limpar ${tabela}: ${error.message}`);
}

export interface CasoJson {
  id: string;
  titulo: string;
  regras: string[];
  entrada: unknown;
  esperado: unknown;
}

export type DadosDoTeste = Catalogo & { casos_de_conferencia: { casos: CasoJson[] } };

export async function importarConfiguracao(
  db: SupabaseClient,
  dados: DadosDoTeste,
  avisar: Avisar = console.log,
) {
  const inserirLinhas = (tabela: string, linhas: Linha[], porVez?: number) =>
    inserir(db, avisar, tabela, linhas, porVez);
  const gravar = (tabela: string, linhas: Linha[], chavePrimaria: string) =>
    gravarCom(db, avisar, tabela, linhas, chavePrimaria);

  avisar("Limpando a configuração anterior…");
  // Filhos primeiro. Regionais e bases ficam: negociações e perfis apontam para elas.
  for (const [tabela, coluna] of [
    ["faixa_mensalidades", "faixa_id"],
    ["faixas", "id"],
    ["tabelas", "id"],
    ["lista_marcas", "id"],
    ["listas_veiculos", "id"],
    ["plano_adicionais", "plano_id"],
    ["plano_servicos", "plano_id"],
    ["plano_regionais", "plano_id"],
    ["planos", "id"],
    ["adicional_conflitos", "adicional_id"],
    ["adicionais", "id"],
    ["servicos", "id"],
    ["categorias", "id"],
    ["base_regionais", "base_id"],
    ["regional_ufs", "uf"],
    ["casos_de_conferencia", "id"],
  ] as const) {
    await esvaziar(db, tabela, coluna);
  }

  avisar("Carregando o dados.json…");
  await gravar("regionais", dados.regionais.map((r) => ({ id: r.id, nome: r.nome })), "id");
  await inserirLinhas(
    "regional_ufs",
    dados.regionais.flatMap((r) => r.ufs.map((uf) => ({ uf: uf.toUpperCase(), regional_id: r.id }))),
  );
  await gravar(
    "bases",
    dados.bases.map((b) => ({ id: b.id, nome: b.nome, publico: b.publico ?? "interno" })),
    "id",
  );
  await inserirLinhas(
    "base_regionais",
    dados.bases.flatMap((b) => b.regionais.map((regional_id) => ({ base_id: b.id, regional_id }))),
  );
  await inserirLinhas(
    "categorias",
    dados.categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo_veiculo: c.tipo_veiculo,
      desempate: c.desempate,
    })),
  );
  await inserirLinhas(
    "servicos",
    dados.servicos.map((s) => ({ id: s.id, nome: s.nome, tipo: s.tipo, descricao: s.descricao ?? null })),
  );
  await inserirLinhas(
    "adicionais",
    dados.adicionais.map((a) => ({ id: a.id, nome: a.nome, preco_centavos: a.preco_centavos })),
  );
  await inserirLinhas(
    "adicional_conflitos",
    dados.adicionais.flatMap((a) =>
      a.conflita_com.map((conflita_com_id) => ({ adicional_id: a.id, conflita_com_id })),
    ),
  );
  await inserirLinhas(
    "planos",
    dados.planos.map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao ?? null,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
    })),
  );
  await inserirLinhas(
    "plano_regionais",
    dados.planos.flatMap((p) => p.regionais.map((regional_id) => ({ plano_id: p.id, regional_id }))),
  );
  await inserirLinhas(
    "plano_servicos",
    dados.planos.flatMap((p) =>
      Object.entries(p.composicao).flatMap(([regional_id, composicao]) =>
        composicao.servicos.map((item, posicao) => ({
          plano_id: p.id,
          regional_id,
          servico_id: item.servico,
          detalhe: item.detalhe ?? null,
          posicao,
        })),
      ),
    ),
  );
  await inserirLinhas(
    "plano_adicionais",
    dados.planos.flatMap((p) =>
      Object.entries(p.composicao).flatMap(([regional_id, composicao]) =>
        composicao.adicionais.map((item, posicao) => ({
          plano_id: p.id,
          regional_id,
          adicional_id: item.adicional,
          preco_centavos: item.preco_centavos,
          posicao,
        })),
      ),
    ),
  );

  await inserirLinhas(
    "listas_veiculos",
    Object.keys(dados.listas_de_veiculos).map((id) => ({ id, nome: `Lista ${id}` })),
  );
  await inserirLinhas(
    "lista_marcas",
    Object.entries(dados.listas_de_veiculos).flatMap(([lista_id, lista]) =>
      Object.entries(lista).flatMap(([categoria_id, marcas]) =>
        marcas.map((m) => ({
          lista_id,
          categoria_id,
          marca: m.marca,
          marca_norm: normalizar(m.marca),
          ano_minimo: m.ano_minimo,
          versoes: m.versoes,
          familias: m.familias,
        })),
      ),
    ),
    100,
  );

  await inserirLinhas(
    "tabelas",
    dados.tabelas.map((t) => ({
      id: t.id,
      regional_id: t.regional,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_id: t.lista_de_veiculos,
    })),
  );

  // As faixas ganham id no banco; as mensalidades são gravadas depois, com esse id.
  let totalFaixas = 0;
  const mensalidades: Linha[] = [];
  for (const tabela of dados.tabelas) {
    const { data, error } = await db
      .from("faixas")
      .insert(
        tabela.faixas.map((f) => ({
          tabela_id: tabela.id,
          categoria_id: f.categoria,
          fipe_de_centavos: f.fipe_de_centavos,
          fipe_ate_centavos: f.fipe_ate_centavos,
          adesao_centavos: f.adesao_centavos,
          participacao_tipo: f.participacao.tipo,
          participacao_centavos: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
          participacao_bps: f.participacao.tipo === "percentual" ? f.participacao.bps : null,
          cobra_rastreador: f.cobra_rastreador,
        })),
      )
      .select("id, categoria_id, fipe_de_centavos");
    if (error) throw new Error(`faixas: ${error.message}`);

    const idDaFaixa = new Map(data.map((f) => [`${f.categoria_id}|${f.fipe_de_centavos}`, f.id]));
    for (const f of tabela.faixas) {
      const faixa_id = idDaFaixa.get(`${f.categoria}|${f.fipe_de_centavos}`);
      if (faixa_id == null) throw new Error(`faixa não encontrada depois de gravar: ${tabela.id}`);
      for (const [plano_id, centavos] of Object.entries(f.mensalidades)) {
        mensalidades.push({ faixa_id, plano_id, centavos });
      }
    }
    totalFaixas += tabela.faixas.length;
  }
  avisar(`  faixas: ${totalFaixas}`);
  await inserirLinhas("faixa_mensalidades", mensalidades);

  await inserirLinhas(
    "casos_de_conferencia",
    dados.casos_de_conferencia.casos.map((c, ordem) => ({
      id: c.id,
      ordem,
      titulo: c.titulo,
      regras: c.regras,
      entrada: c.entrada,
      esperado: c.esperado,
    })),
  );
}
