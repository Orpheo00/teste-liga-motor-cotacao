"use server";

import { revalidatePath } from "next/cache";
import { comoAdmin, emLista, lista, texto } from "@/lib/configuracao";
import { identificador } from "@/lib/formatos";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";
import { UFS } from "@/lib/ufs";

const ufsValidas = (dados: FormData) =>
  lista(dados, "ufs")
    .map((u) => u.toUpperCase())
    .filter((u) => UFS.some((x) => x.sigla === u));

export async function criarRegional(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome da regional.");
  const { error } = await db.from("regionais").insert({ id: identificador(nome), nome });
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/regionais");
  return deuCerto("Regional criada. Marque os estados dela.");
}

export async function salvarRegional(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  if (nome.length < 2) return falhou("Informe o nome da regional.");
  const ufs = ufsValidas(dados);

  const { error } = await db.from("regionais").update({ nome }).eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));

  // Cada estado pertence a uma regional só: marcar aqui tira da outra.
  if (ufs.length) {
    const { error: e1 } = await db
      .from("regional_ufs")
      .upsert(ufs.map((uf) => ({ uf, regional_id: id })), { onConflict: "uf" });
    if (e1) return falhou(mensagemDoBanco(e1));
  }
  let apagar = db.from("regional_ufs").delete().eq("regional_id", id);
  if (ufs.length) apagar = apagar.not("uf", "in", emLista(ufs));
  const { error: e2 } = await apagar;
  if (e2) return falhou(mensagemDoBanco(e2));

  revalidatePath("/configuracao/regionais");
  return deuCerto("Regional salva.");
}

export async function apagarRegional(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("regionais").delete().eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/regionais");
  return deuCerto("Regional apagada.");
}
