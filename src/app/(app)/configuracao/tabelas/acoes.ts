"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { comoAdmin, inteiro, texto, textoOuNulo } from "@/lib/configuracao";
import { deuCerto, falhou, mensagemDoBanco, type EstadoForm } from "@/lib/formulario";
import { dataValida, somarDias } from "@/lib/motor/datas";

interface FaixaDoBanco {
  id: number;
  categoria_id: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao_tipo: string;
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
}

export async function criarTabela(_e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const regional_id = texto(dados, "regional_id");
  const nome = texto(dados, "nome");
  const vigente_de = texto(dados, "vigente_de");
  const copiarDe = textoOuNulo(dados, "copiar_de");
  if (!regional_id) return falhou("Escolha a regional.");
  if (nome.length < 2) return falhou("Informe o nome da tabela.");
  if (!dataValida(vigente_de)) return falhou("Informe a data em que a tabela começa a valer.");

  let adesao = inteiro(dados, "adesao_padrao_centavos");
  let lista_id = textoOuNulo(dados, "lista_id");
  let origem: { adesao_padrao_centavos: number; lista_id: string } | null = null;
  if (copiarDe) {
    const { data } = await db
      .from("tabelas")
      .select("adesao_padrao_centavos, lista_id")
      .eq("id", copiarDe)
      .maybeSingle();
    if (!data) return falhou("A tabela de origem não existe mais.");
    origem = data;
    adesao ??= data.adesao_padrao_centavos;
    lista_id ??= data.lista_id;
  }
  if (adesao == null) return falhou("Informe a adesão padrão.");
  if (!lista_id) return falhou("Escolha a lista de veículos.");

  // O identificador segue o padrão das tabelas importadas: regional-data.
  let id = `${regional_id}-${vigente_de}`;
  const { data: existentes } = await db.from("tabelas").select("id").like("id", `${id}%`);
  if (existentes?.length) id = `${id}-${existentes.length + 1}`;

  const { error } = await db
    .from("tabelas")
    .insert({ id, regional_id, nome, vigente_de, vigente_ate: null, adesao_padrao_centavos: adesao, lista_id });
  if (error) return falhou(mensagemDoBanco(error));

  if (copiarDe && origem) {
    const { data: paraCopiar, error: e0 } = await db
      .from("faixas")
      .select(
        "id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador",
      )
      .eq("tabela_id", copiarDe)
      .order("id")
      .limit(1000);
    if (e0) return falhou(mensagemDoBanco(e0));

    for (const faixa of (paraCopiar ?? []) as FaixaDoBanco[]) {
      const { id: idAntigo, ...campos } = faixa;
      const { data: nova, error: e1 } = await db
        .from("faixas")
        .insert({ ...campos, tabela_id: id })
        .select("id")
        .single();
      if (e1 || !nova) return falhou(mensagemDoBanco(e1));
      const { data: mensalidades } = await db
        .from("faixa_mensalidades")
        .select("plano_id, centavos")
        .eq("faixa_id", idAntigo);
      if (mensalidades?.length) {
        const { error: e2 } = await db
          .from("faixa_mensalidades")
          .insert(mensalidades.map((m) => ({ ...m, faixa_id: nova.id })));
        if (e2) return falhou(mensagemDoBanco(e2));
      }
    }
  }

  // Encerra as tabelas abertas da mesma regional na véspera, como a operação faz.
  if (dados.get("encerrar_anteriores") === "on") {
    await db
      .from("tabelas")
      .update({ vigente_ate: somarDias(vigente_de, -1) })
      .eq("regional_id", regional_id)
      .is("vigente_ate", null)
      .lt("vigente_de", vigente_de);
  }

  revalidatePath("/configuracao/tabelas");
  redirect(`/configuracao/tabelas/${id}`);
}

export async function salvarTabela(id: string, _e: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const nome = texto(dados, "nome");
  const vigente_de = texto(dados, "vigente_de");
  const vigente_ate = textoOuNulo(dados, "vigente_ate");
  const adesao = inteiro(dados, "adesao_padrao_centavos");
  const lista_id = texto(dados, "lista_id");
  if (nome.length < 2) return falhou("Informe o nome da tabela.");
  if (!dataValida(vigente_de)) return falhou("Data de início inválida.");
  if (vigente_ate && !dataValida(vigente_ate)) return falhou("Data de fim inválida.");
  if (vigente_ate && vigente_ate < vigente_de) return falhou("O fim da vigência não pode ser antes do início.");
  if (adesao == null) return falhou("Informe a adesão padrão.");
  if (!lista_id) return falhou("Escolha a lista de veículos.");

  const { error } = await db
    .from("tabelas")
    .update({ nome, vigente_de, vigente_ate, adesao_padrao_centavos: adesao, lista_id })
    .eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/tabelas");
  revalidatePath(`/configuracao/tabelas/${id}`);
  return deuCerto("Tabela salva. As cotações já geradas não mudam.");
}

export async function apagarTabela(id: string): Promise<EstadoForm> {
  const { db } = await comoAdmin();
  const { error } = await db.from("tabelas").delete().eq("id", id);
  if (error) return falhou(mensagemDoBanco(error));
  revalidatePath("/configuracao/tabelas");
  redirect("/configuracao/tabelas");
}

const centavos = z.number().int().min(0).max(100_000_000_00);
const esquemaFaixas = z
  .array(
    z.object({
      fipe_de_centavos: centavos,
      fipe_ate_centavos: centavos,
      adesao_centavos: centavos.nullable(),
      participacao_tipo: z.enum(["fixa", "percentual"]),
      participacao_centavos: centavos.nullable(),
      participacao_bps: z.number().int().min(0).max(10_000).nullable(),
      cobra_rastreador: z.boolean(),
      mensalidades: z.record(z.string().max(80), centavos),
    }),
  )
  .max(200);

/** Troca todas as faixas de uma categoria da tabela pelas que vieram da tela. */
export async function salvarFaixas(
  tabelaId: string,
  categoriaId: string,
  faixasBrutas: unknown,
): Promise<{ erro?: string; ok?: string }> {
  const { db } = await comoAdmin();
  const lidas = esquemaFaixas.safeParse(faixasBrutas);
  if (!lidas.success) return { erro: "Há valor inválido em alguma faixa. Confira os campos." };
  const faixas = [...lidas.data].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);

  for (const [i, f] of faixas.entries()) {
    const numero = i + 1;
    if (f.fipe_ate_centavos < f.fipe_de_centavos) return { erro: `Faixa ${numero}: o "até" é menor que o "de".` };
    if (f.participacao_tipo === "fixa" && f.participacao_centavos == null) {
      return { erro: `Faixa ${numero}: informe o valor da participação.` };
    }
    if (f.participacao_tipo === "percentual" && f.participacao_bps == null) {
      return { erro: `Faixa ${numero}: informe o percentual da participação.` };
    }
    if (i > 0 && f.fipe_de_centavos <= faixas[i - 1].fipe_ate_centavos) {
      return { erro: `Faixa ${numero} começa dentro da faixa ${i}: as faixas não podem se sobrepor.` };
    }
  }

  const { data: antigas, error: e0 } = await db
    .from("faixas")
    .select("id")
    .eq("tabela_id", tabelaId)
    .eq("categoria_id", categoriaId);
  if (e0) return { erro: mensagemDoBanco(e0) };

  // Grava as novas primeiro; só apaga as antigas se tudo deu certo.
  const novosIds: number[] = [];
  const desfazer = async () => {
    if (novosIds.length) await db.from("faixas").delete().in("id", novosIds);
  };
  for (const f of faixas) {
    const { mensalidades, ...campos } = f;
    const { data: nova, error } = await db
      .from("faixas")
      .insert({
        ...campos,
        participacao_centavos: campos.participacao_tipo === "fixa" ? campos.participacao_centavos : null,
        participacao_bps: campos.participacao_tipo === "percentual" ? campos.participacao_bps : null,
        tabela_id: tabelaId,
        categoria_id: categoriaId,
      })
      .select("id")
      .single();
    if (error || !nova) {
      await desfazer();
      return { erro: mensagemDoBanco(error) };
    }
    novosIds.push(nova.id);
    const linhas = Object.entries(mensalidades).map(([plano_id, valor]) => ({
      faixa_id: nova.id,
      plano_id,
      centavos: valor,
    }));
    if (linhas.length) {
      const { error: e1 } = await db.from("faixa_mensalidades").insert(linhas);
      if (e1) {
        await desfazer();
        return { erro: mensagemDoBanco(e1) };
      }
    }
  }

  if (antigas?.length) {
    const { error } = await db
      .from("faixas")
      .delete()
      .in(
        "id",
        antigas.map((f) => f.id),
      );
    if (error) return { erro: mensagemDoBanco(error) };
  }

  revalidatePath(`/configuracao/tabelas/${tabelaId}`);
  revalidatePath("/configuracao/tabelas");
  return { ok: `${faixas.length} faixas salvas. Vale para as próximas cotações.` };
}
