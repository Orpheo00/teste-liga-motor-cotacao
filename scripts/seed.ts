/**
 * Carrega o data/dados.json no banco e cria os usuários de teste.
 *
 *   npm run seed
 *
 * Usa a chave de serviço do .env.local (nunca vai para o navegador nem para o Git).
 * Pode rodar de novo: a configuração volta ao que está no dados.json; negociações
 * e cotações já gravadas não são tocadas.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizar } from "../src/lib/motor/normalizar";
import type { Catalogo } from "../src/lib/motor/tipos";

for (const arquivo of [".env.local", ".env"]) {
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}

const db: SupabaseClient = createClient(url, chave, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Linha = Record<string, unknown>;

async function inserir(tabela: string, linhas: Linha[], porVez = 500) {
  for (let i = 0; i < linhas.length; i += porVez) {
    const { error } = await db.from(tabela).insert(linhas.slice(i, i + porVez));
    if (error) throw new Error(`${tabela}: ${error.message}`);
  }
  console.log(`  ${tabela}: ${linhas.length}`);
}

async function gravar(tabela: string, linhas: Linha[], chavePrimaria: string) {
  const { error } = await db.from(tabela).upsert(linhas, { onConflict: chavePrimaria });
  if (error) throw new Error(`${tabela}: ${error.message}`);
  console.log(`  ${tabela}: ${linhas.length}`);
}

async function esvaziar(tabela: string, coluna: string) {
  const { error } = await db.from(tabela).delete().not(coluna, "is", null);
  if (error) throw new Error(`limpar ${tabela}: ${error.message}`);
}

interface CasoJson {
  id: string;
  titulo: string;
  regras: string[];
  entrada: unknown;
  esperado: unknown;
}

async function carregarConfiguracao() {
  const dados = JSON.parse(readFileSync(resolve("data/dados.json"), "utf8")) as Catalogo & {
    casos_de_conferencia: { casos: CasoJson[] };
  };

  console.log("Limpando a configuração anterior…");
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
    await esvaziar(tabela, coluna);
  }

  console.log("Carregando o dados.json…");
  await gravar("regionais", dados.regionais.map((r) => ({ id: r.id, nome: r.nome })), "id");
  await inserir(
    "regional_ufs",
    dados.regionais.flatMap((r) => r.ufs.map((uf) => ({ uf: uf.toUpperCase(), regional_id: r.id }))),
  );
  await gravar(
    "bases",
    dados.bases.map((b) => ({ id: b.id, nome: b.nome, publico: b.publico ?? "interno" })),
    "id",
  );
  await inserir(
    "base_regionais",
    dados.bases.flatMap((b) => b.regionais.map((regional_id) => ({ base_id: b.id, regional_id }))),
  );
  await inserir(
    "categorias",
    dados.categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo_veiculo: c.tipo_veiculo,
      desempate: c.desempate,
    })),
  );
  await inserir(
    "servicos",
    dados.servicos.map((s) => ({ id: s.id, nome: s.nome, tipo: s.tipo, descricao: s.descricao ?? null })),
  );
  await inserir(
    "adicionais",
    dados.adicionais.map((a) => ({ id: a.id, nome: a.nome, preco_centavos: a.preco_centavos })),
  );
  await inserir(
    "adicional_conflitos",
    dados.adicionais.flatMap((a) =>
      a.conflita_com.map((conflita_com_id) => ({ adicional_id: a.id, conflita_com_id })),
    ),
  );
  await inserir(
    "planos",
    dados.planos.map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao ?? null,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
    })),
  );
  await inserir(
    "plano_regionais",
    dados.planos.flatMap((p) => p.regionais.map((regional_id) => ({ plano_id: p.id, regional_id }))),
  );
  await inserir(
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
  await inserir(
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

  await inserir(
    "listas_veiculos",
    Object.keys(dados.listas_de_veiculos).map((id) => ({ id, nome: `Lista ${id}` })),
  );
  await inserir(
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

  await inserir(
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
  console.log(`  faixas: ${totalFaixas}`);
  await inserir("faixa_mensalidades", mensalidades);

  await inserir(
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

async function criarUsuario(dadosUsuario: {
  email: string;
  senha: string;
  nome: string;
  papel: "admin" | "vendedor";
  base_id: string;
  whatsapp: string;
}) {
  const { email, senha, nome, papel, base_id, whatsapp } = dadosUsuario;
  let id: string | undefined;

  const criado = await db.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (criado.data.user) {
    id = criado.data.user.id;
  } else {
    // Já existe: procura e atualiza a senha.
    const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw new Error(`usuários: ${error.message}`);
    id = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
    if (!id) throw new Error(`não consegui criar ${email}: ${criado.error?.message}`);
    const atualizado = await db.auth.admin.updateUserById(id, { password: senha, email_confirm: true });
    if (atualizado.error) throw new Error(`senha de ${email}: ${atualizado.error.message}`);
  }

  const { error } = await db
    .from("perfis")
    .upsert({ id, nome, email, papel, base_id, whatsapp, ativo: true }, { onConflict: "id" });
  if (error) throw new Error(`perfil de ${email}: ${error.message}`);
}

async function criarUsuariosDeTeste() {
  const gerarSenha = () => randomBytes(9).toString("base64url");
  const usuarios = [
    {
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@farol.example.com",
      senha: process.env.SEED_ADMIN_SENHA || gerarSenha(),
      nome: "Ana Administradora",
      papel: "admin" as const,
      base_id: "ligados-internos",
      whatsapp: "11999990001",
    },
    {
      email: process.env.SEED_VENDEDOR_EMAIL ?? "vendedor@farol.example.com",
      senha: process.env.SEED_VENDEDOR_SENHA || gerarSenha(),
      nome: "Vítor Vendedor",
      papel: "vendedor" as const,
      base_id: "ligados-internos",
      whatsapp: "11999990002",
    },
  ];

  console.log("Criando os usuários de teste…");
  for (const usuario of usuarios) {
    await criarUsuario(usuario);
    console.log(`  ${usuario.papel.padEnd(8)} ${usuario.email}  senha: ${usuario.senha}`);
  }
}

async function main() {
  await carregarConfiguracao();
  await criarUsuariosDeTeste();
  console.log("Pronto: dá para cotar.");
}

main().catch((e) => {
  console.error("\nO seed parou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
