"use server";

import { revalidatePath } from "next/cache";
import { comoAdmin, texto, textoOuNulo } from "@/lib/configuracao";
import { identificador } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";

function lerServico(dados: FormData) {
  const nome = texto(dados, "nome");
  if (nome.length < 2) return null;
  return {
    nome,
    tipo: texto(dados, "tipo") === "assistencia" ? "assistencia" : "beneficio",
    descricao: textoOuNulo(dados, "descricao"),
  };
}

export async function criarServico(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const servico = lerServico(dados);
  if (!servico) return falhou("Informe o nome do serviço.");
  const { error } = await db.from("servicos").insert({ id: identificador(servico.nome), ...servico });
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/servicos");
  return deuCerto("Serviço criado. Inclua nos planos em Configuração > Planos.");
}

export async function salvarServico(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const servico = lerServico(dados);
  if (!servico) return falhou("Informe o nome do serviço.");
  const { error } = await db.from("servicos").update(servico).eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/servicos");
  return deuCerto("Serviço salvo.");
}

export async function apagarServico(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("servicos").delete().eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/servicos");
  return deuCerto("Serviço apagado.");
}
