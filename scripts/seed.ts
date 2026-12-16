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
import { importarConfiguracao, type DadosDoTeste } from "./importar";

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
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@carmim.example.com",
      senha: process.env.SEED_ADMIN_SENHA || gerarSenha(),
      nome: "Ana Administradora",
      papel: "admin" as const,
      base_id: "ligados-internos",
      whatsapp: "11999990001",
    },
    {
      email: process.env.SEED_VENDEDOR_EMAIL ?? "vendedor@carmim.example.com",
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
  const dados = JSON.parse(readFileSync(resolve("data/dados.json"), "utf8")) as DadosDoTeste;
  await importarConfiguracao(db, dados);
  await criarUsuariosDeTeste();
  console.log("Pronto: dá para cotar.");
}

main().catch((e) => {
  console.error("\nO seed parou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
