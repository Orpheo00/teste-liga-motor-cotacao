import "server-only";
import { z } from "zod";
import { exigirSessao, type Sessao } from "@/lib/auth";
import { carregarCatalogo } from "@/lib/catalogo/carregar";
import { cotar } from "@/lib/motor/cotar";
import { dataValida, hojeEmSaoPaulo } from "@/lib/motor/datas";
import type { Catalogo, EntradaCotacao, Resultado } from "@/lib/motor/tipos";
import type { Negociacao } from "@/lib/negociacoes/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/** O que o vendedor ajusta na tela de cotação. Vem do navegador, então é conferido. */
const esquemaAjustes = z.object({
  data: z.string().nullish(),
  base: z.string().max(80).nullish(),
  plano: z.string().max(80).nullish(),
  adicionais: z.record(z.string().max(80), z.array(z.string().max(80)).max(50)).nullish(),
  adesoes: z.record(z.string().max(80), z.number().int().min(0).max(100_000_000)).nullish(),
  cupom_pct: z.number().nullish(),
});

export type Ajustes = z.infer<typeof esquemaAjustes>;

export interface CotacaoPreparada {
  sessao: Sessao;
  negociacao: Negociacao;
  entrada: EntradaCotacao;
  catalogo: Catalogo;
  resultado: Resultado;
}

/**
 * Monta a entrada a partir da negociação gravada e dos ajustes, lê o catálogo
 * do banco e roda o motor. É o único caminho até um preço: a prévia da tela e a
 * cotação gravada passam por aqui.
 */
export async function prepararCotacao(negociacaoId: string, ajustesBrutos: unknown): Promise<CotacaoPreparada | null> {
  const sessao = await exigirSessao();
  const ajustes = esquemaAjustes.safeParse(ajustesBrutos ?? {});
  const a: Ajustes = ajustes.success ? ajustes.data : {};

  const db = await criarClienteServidor();
  // O RLS só devolve a negociação se ela for de quem está logado (ou se for admin).
  const { data: negociacao } = await db.from("negociacoes").select("*").eq("id", negociacaoId).maybeSingle();
  if (!negociacao) return null;
  const n = negociacao as Negociacao;

  const entrada: EntradaCotacao = {
    data: dataValida(a.data) ? a.data : hojeEmSaoPaulo(),
    // Só o administrador pode cotar por outra base.
    base: sessao.admin && a.base ? a.base : n.base_id,
    uf: n.uf,
    tipo: n.veiculo_tipo,
    marca: n.veiculo_marca,
    modelo: n.veiculo_modelo,
    ano_modelo: n.veiculo_ano,
    valor_fipe_centavos: Number(n.valor_fipe_centavos),
    plano: a.plano || null,
    adicionais: a.adicionais ?? null,
    adesoes: a.adesoes ?? null,
    cupom_pct: a.cupom_pct ?? null,
  };

  const catalogo = await carregarCatalogo(db, [n.veiculo_marca]);
  const resultado: Resultado = ajustes.success
    ? cotar(entrada, catalogo)
    : { status: "erro", erro: "entrada_invalida", mensagem: "Os ajustes da cotação estão em formato inválido." };

  return { sessao, negociacao: n, entrada, catalogo, resultado };
}

/** Nomes para a tela mostrar de onde veio o preço e quais adicionais se excluem. */
export function contextoDaCotacao(catalogo: Catalogo, entrada: EntradaCotacao, resultado: Resultado) {
  const nome = (lista: { id: string; nome: string }[], id: string | null | undefined) =>
    lista.find((x) => x.id === id)?.nome ?? null;

  const conflitos: Record<string, string[]> = {};
  for (const adicional of catalogo.adicionais) {
    for (const outro of adicional.conflita_com) {
      (conflitos[adicional.id] ??= []).push(outro);
      (conflitos[outro] ??= []).push(adicional.id);
    }
  }

  const comLocal = resultado.status !== "erro";
  return {
    base: nome(catalogo.bases, entrada.base),
    regional: comLocal ? nome(catalogo.regionais, resultado.regional) : null,
    tabela: comLocal ? nome(catalogo.tabelas, resultado.tabela) : null,
    categoria: comLocal ? nome(catalogo.categorias, resultado.categoria) : null,
    conflitos,
  };
}

export type ContextoDaCotacao = ReturnType<typeof contextoDaCotacao>;
