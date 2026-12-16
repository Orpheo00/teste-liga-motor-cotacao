"use server";

import { revalidatePath } from "next/cache";
import { comoAdmin, inteiro, lista, texto } from "@/lib/configuracao";
import { identificador } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";

export async function criarAdicional(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome do adicional.");
  const preco_centavos = inteiro(dados, "preco_centavos") ?? 0;
  const { error } = await db.from("adicionais").insert({ id: identificador(nome), nome, preco_centavos });
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/adicionais");
  return deuCerto("Adicional criado. Para oferecer, inclua nos planos em Configuração > Planos.");
}

export async function salvarAdicional(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome do adicional.");
  const preco_centavos = inteiro(dados, "preco_centavos") ?? 0;
  const conflitos = lista(dados, "conflitos").filter((c) => c !== id);

  const { error } = await db.from("adicionais").update({ nome, preco_centavos }).eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));

  // O conflito vale nos dois sentidos; fica gravado uma vez, a partir deste adicional.
  const { error: e1 } = await db
    .from("adicional_conflitos")
    .delete()
    .or(`adicional_id.eq.${id},conflita_com_id.eq.${id}`);
  if (e1) return falhou(mensagemDoBanco(e1));
  if (conflitos.length) {
    const { error: e2 } = await db
      .from("adicional_conflitos")
      .insert(conflitos.map((conflita_com_id) => ({ adicional_id: id, conflita_com_id })));
    if (e2) return falhou(mensagemDoBanco(e2));
  }

  // O preço que vale na cotação é o que está em cada plano (R19).
  let aviso = "Adicional salvo.";
  if (dados.get("aplicar_nos_planos") === "on") {
    const { data, error: e3 } = await db
      .from("plano_adicionais")
      .update({ preco_centavos })
      .eq("adicional_id", id)
      .select("plano_id");
    if (e3) return falhou(mensagemDoBanco(e3));
    aviso = `Adicional salvo e preço aplicado em ${data?.length ?? 0} composições de plano.`;
  }

  revalidatePath("/configuracao/adicionais");
  revalidatePath("/configuracao/planos");
  return deuCerto(aviso);
}

export async function apagarAdicional(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("adicionais").delete().eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/adicionais");
  return deuCerto("Adicional apagado.");
}
