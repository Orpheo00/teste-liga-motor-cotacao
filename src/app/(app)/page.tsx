import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PlusCircle } from "lucide-react";
import { Aviso, CabecalhoDaPagina, Cartao, Selo, Vazio, classesBotao } from "@/components/ui/basicos";
import { exigirSessao } from "@/lib/auth";
import { dataBr, numeroCotacao, reais } from "@/lib/formatos";
import { hojeEmSaoPaulo, somarDias } from "@/lib/motor/datas";
import { ETAPAS, ETAPAS_ABERTAS, descricaoDoVeiculo, etapaPorId, type Etapa } from "@/lib/negociacoes/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Início" };

interface Linha {
  id: string;
  cliente_nome: string;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano: number | null;
  etapa: Etapa;
  proposta_enviada_em: string | null;
  atualizado_em: string;
  cotacoes: {
    numero: number;
    status: string;
    valida_ate: string | null;
    plano_escolhido_nome: string | null;
    mensalidade_final_centavos: number | null;
    criada_em: string;
  }[];
}

/** O instante em que o dia começou em São Paulo (UTC−3, sem horário de verão). */
const inicioDoDia = (dia: string) => new Date(`${dia}T00:00:00-03:00`).toISOString();

export default async function Inicio({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const sessao = await exigirSessao();
  const db = await criarClienteServidor();
  const hoje = hojeEmSaoPaulo();
  const comecoDoMes = `${hoje.slice(0, 8)}01`;

  const [{ data: negociacoes }, { count: enviadasHoje }, { data: idasParaVenda }] = await Promise.all([
    db
      .from("negociacoes")
      .select(
        "id, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano, etapa, proposta_enviada_em, atualizado_em, cotacoes(numero, status, valida_ate, plano_escolhido_nome, mensalidade_final_centavos, criada_em)",
      )
      .order("atualizado_em", { ascending: false })
      .limit(500),
    db
      .from("negociacao_eventos")
      .select("id", { count: "exact", head: true })
      .eq("tipo", "proposta_enviada")
      .gte("criado_em", inicioDoDia(hoje)),
    db
      .from("negociacao_eventos")
      .select("negociacao_id")
      .eq("tipo", "etapa_alterada")
      .eq("para_etapa", "venda")
      .gte("criado_em", inicioDoDia(comecoDoMes))
      .limit(2000),
  ]);

  const lista = (negociacoes ?? []) as unknown as Linha[];
  // Venda do mês é a negociação que foi para Venda neste mês e continua lá:
  // a que voltou de etapa, ou foi e voltou mais de uma vez, não conta em dobro.
  const emVenda = new Set(lista.filter((n) => n.etapa === "venda").map((n) => n.id));
  const vendasNoMes = new Set(
    ((idasParaVenda ?? []) as { negociacao_id: string }[]).map((e) => e.negociacao_id).filter((id) => emVenda.has(id)),
  ).size;
  const abertas = lista.filter((n) => ETAPAS_ABERTAS.includes(n.etapa));
  const porEtapa = (etapa: Etapa) => lista.filter((n) => n.etapa === etapa).length;
  const ultimaOk = (n: Linha) =>
    [...n.cotacoes].filter((c) => c.status === "ok").sort((a, b) => b.criada_em.localeCompare(a.criada_em))[0];

  // Propostas de negociações abertas que vencem em até 2 dias (ou já venceram).
  const limite = somarDias(hoje, 2);
  const vencendo = abertas
    .map((n) => ({ n, c: ultimaOk(n) }))
    .filter((x) => x.c?.valida_ate && x.c.valida_ate <= limite)
    .sort((a, b) => (a.c!.valida_ate! < b.c!.valida_ate! ? -1 : 1))
    .slice(0, 6);

  const primeiroNome = sessao.perfil.nome.split(" ")[0];

  return (
    <div>
      <CabecalhoDaPagina titulo={`Olá, ${primeiroNome}`} descricao={`Resumo de ${dataBr(hoje)}.`}>
        <Link href="/negociacoes/nova" className={classesBotao("destaque")}>
          <PlusCircle className="h-4 w-4" /> Nova negociação
        </Link>
      </CabecalhoDaPagina>

      {aviso === "sem-permissao" ? (
        <Aviso tipo="atencao" className="mb-4">
          A Configuração é só para administradores.
        </Aviso>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Indicador rotulo="Negociações abertas" valor={abertas.length} href="/negociacoes" detalhe="Novo lead, cotação e em negociação" />
        <Indicador rotulo="Propostas enviadas hoje" valor={enviadasHoje ?? 0} href="/cotacoes" detalhe="Envios registrados pelo WhatsApp" />
        <Indicador rotulo="Vendas no mês" valor={vendasNoMes} href="/negociacoes" detalhe={`Desde ${dataBr(comecoDoMes)}`} />
      </div>

      <Cartao className="mt-6 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-marca-900">Funil</h2>
          <Link href="/negociacoes" className="inline-flex items-center gap-1 text-sm text-marca-600 hover:underline">
            Abrir o funil <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ETAPAS.map((e) => (
            <li key={e.id} className="rounded-lg border border-neutro-200 px-3 py-2.5">
              <p className="text-xs text-slate-500">{e.nome}</p>
              <p className="font-display text-2xl font-semibold text-marca-900 tabular-nums">{porEtapa(e.id)}</p>
            </li>
          ))}
        </ol>
      </Cartao>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-3 text-base font-semibold text-marca-900">Propostas vencendo</h2>
          {vencendo.length === 0 ? (
            <Vazio titulo="Nenhuma proposta vencendo">As propostas das negociações abertas estão em dia.</Vazio>
          ) : (
            <ul className="space-y-2">
              {vencendo.map(({ n, c }) => (
                <li key={n.id}>
                  <Link href={`/negociacoes/${n.id}`} className="block">
                    <Cartao className="flex items-center justify-between gap-3 p-3 hover:border-marca-300">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-marca-900">{n.cliente_nome}</p>
                        <p className="truncate text-xs text-slate-600">
                          nº {numeroCotacao(c!.numero)} · {descricaoDoVeiculo(n)}
                        </p>
                      </div>
                      <Selo tom={c!.valida_ate! < hoje ? "vermelho" : "ambar"}>
                        {c!.valida_ate! < hoje ? "Venceu" : "Vence"} {dataBr(c!.valida_ate)}
                      </Selo>
                    </Cartao>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-3 text-base font-semibold text-marca-900">Mexidas por último</h2>
          {lista.length === 0 ? (
            <Vazio titulo="Nenhuma negociação ainda">
              <Link href="/negociacoes/nova" className="text-marca-600 underline">
                Cadastre o primeiro cliente
              </Link>
            </Vazio>
          ) : (
            <ul className="space-y-2">
              {lista.slice(0, 6).map((n) => {
                const etapa = etapaPorId(n.etapa);
                const c = ultimaOk(n);
                return (
                  <li key={n.id}>
                    <Link href={`/negociacoes/${n.id}`} className="block">
                      <Cartao className="flex items-center justify-between gap-3 p-3 hover:border-marca-300">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-marca-900">{n.cliente_nome}</p>
                          <p className="truncate text-xs text-slate-600">
                            {descricaoDoVeiculo(n)}
                            {c?.mensalidade_final_centavos != null
                              ? ` · ${reais(c.mensalidade_final_centavos)}/mês`
                              : ""}
                          </p>
                        </div>
                        <Selo tom={etapa.tom}>{etapa.nome}</Selo>
                      </Cartao>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Indicador({
  rotulo,
  valor,
  detalhe,
  href,
}: {
  rotulo: string;
  valor: number;
  detalhe: string;
  href: string;
}) {
  return (
    <Link href={href} className="block">
      <Cartao className="p-4 hover:border-marca-300 sm:p-5">
        <p className="text-sm text-slate-600">{rotulo}</p>
        <p className="mt-1 font-display text-4xl font-semibold tracking-tight text-marca-900 tabular-nums">{valor}</p>
        <p className="mt-1 text-xs text-slate-500">{detalhe}</p>
      </Cartao>
    </Link>
  );
}
