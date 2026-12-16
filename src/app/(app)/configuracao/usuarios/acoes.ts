"use server";

import { revalidatePath } from "next/cache";
import { comoAdmin, texto, textoOuNulo } from "@/lib/configuracao";
import { apenasDigitos } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";
import { criarClienteAdmin } from "@/lib/supabase/admin";

const SENHA_MINIMA = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const papelValido = (v: string) => (v === "admin" ? "admin" : "vendedor");

function whatsappDe(dados: FormData): string | null | undefined {
  const digitos = apenasDigitos(texto(dados, "whatsapp"));
  if (!digitos) return null;
  return digitos.length === 10 || digitos.length === 11 ? digitos : undefined;
}

// Usuário é cadastro do servidor: a conta nasce com a chave de serviço, depois
// de conferir que quem pediu é administrador.

export async function criarUsuario(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await comoAdmin();
  const nome = texto(dados, "nome");
  const email = texto(dados, "email").toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  const base_id = textoOuNulo(dados, "base_id");
  const whatsapp = whatsappDe(dados);
  if (nome.length < 2) return falhou("Informe o nome.");
  if (!EMAIL.test(email)) return falhou("Informe um e-mail válido.");
  if (senha.length < SENHA_MINIMA) return falhou(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
  if (!base_id) return falhou("Escolha a base em que a pessoa trabalha.");
  if (whatsapp === undefined) return falhou("WhatsApp inválido: informe o DDD e o número.");

  const admin = criarClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) {
    return falhou(
      /already|registered|exists/i.test(error?.message ?? "")
        ? "Já existe um usuário com esse e-mail."
        : `Não foi possível criar o usuário: ${error?.message ?? "erro desconhecido"}`,
    );
  }

  const { error: e1 } = await admin
    .from("perfis")
    .insert({ id: data.user.id, nome, email, whatsapp, papel: papelValido(texto(dados, "papel")), base_id, ativo: true });
  if (e1) {
    // Sem perfil a conta não entra em lugar nenhum: desfaz para não sobrar órfã.
    await admin.auth.admin.deleteUser(data.user.id);
    return falhou(mensagemDoBanco(e1));
  }

  revalidatePath("/configuracao/usuarios");
  return deuCerto(`Usuário criado. Passe o e-mail e a senha para ${nome}.`);
}

export async function salvarUsuario(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { sessao } = await comoAdmin();
  const nome = texto(dados, "nome");
  const papel = papelValido(texto(dados, "papel"));
  const base_id = textoOuNulo(dados, "base_id");
  const ativo = dados.get("ativo") === "on";
  const whatsapp = whatsappDe(dados);
  if (nome.length < 2) return falhou("Informe o nome.");
  if (!base_id) return falhou("Escolha a base em que a pessoa trabalha.");
  if (whatsapp === undefined) return falhou("WhatsApp inválido: informe o DDD e o número.");
  if (id === sessao.perfil.id && (!ativo || papel !== "admin")) {
    return falhou("Você não pode desativar nem tirar a administração do seu próprio usuário.");
  }

  const admin = criarClienteAdmin();
  const { error } = await admin.from("perfis").update({ nome, papel, base_id, ativo, whatsapp }).eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));

  revalidatePath("/configuracao/usuarios");
  return deuCerto(ativo ? "Usuário salvo." : "Usuário salvo e desativado: ele não entra mais no sistema.");
}

export async function trocarSenha(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await comoAdmin();
  const senha = String(dados.get("senha") ?? "");
  if (senha.length < SENHA_MINIMA) return falhou(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);

  const admin = criarClienteAdmin();
  const { error } = await admin.auth.admin.updateUserById(id, { password: senha });
  if (error) return falhou(`Não foi possível trocar a senha: ${error.message}`);
  return deuCerto("Senha trocada. Passe a nova senha para a pessoa.");
}
