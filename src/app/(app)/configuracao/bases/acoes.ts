"use server";

import { revalidatePath } from "next/cache";
import { comoAdmin, emLista, lista, texto } from "@/lib/configuracao";
import { identificador } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";

const publicoValido = (v: string) => (v === "externo" ? "externo" : "interno");

export async function criarBase(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome da base.");
  const { error } = await db
    .from("bases")
    .insert({ id: identificador(nome, "-"), nome, publico: publicoValido(texto(dados, "publico")) });
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/bases");
  return deuCerto("Base criada. Marque as regionais que ela atende.");
}

export async function salvarBase(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome da base.");
  const regionais = lista(dados, "regionais");

  const { error } = await db
    .from("bases")
    .update({ nome, publico: publicoValido(texto(dados, "publico")) })
    .eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));

  if (regionais.length) {
    const { error: e1 } = await db
      .from("base_regionais")
      .upsert(regionais.map((regional_id) => ({ base_id: id, regional_id })), {
        onConflict: "base_id,regional_id",
      });
    if (e1) return falhou(mensagemDoBanco(e1));
  }
  let apagar = db.from("base_regionais").delete().eq("base_id", id);
  if (regionais.length) apagar = apagar.not("regional_id", "in", emLista(regionais));
  const { error: e2 } = await apagar;
  if (e2) return falhou(mensagemDoBanco(e2));

  revalidatePath("/configuracao/bases");
  return deuCerto("Base salva.");
}

export async function apagarBase(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("bases").delete().eq("id", id);
  if (error) {
    return falhou(
      error.code === "23503"
        ? "Essa base tem usuários ou negociações e não pode ser apagada."
        : mensagemDoBanco(error),
    );
  }
  revalidatePath("/configuracao/bases");
  return deuCerto("Base apagada.");
}
