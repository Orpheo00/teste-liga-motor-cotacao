import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, CircleSlash, Mail, MessageCircle, Pencil, PlusCircle } from "lucide-react";
import { AcoesDaProposta } from "@/components/negociacoes/acoes-da-proposta";
import { MoverEtapa } from "@/components/negociacoes/mover-etapa";
import { Aviso, CabecalhoDaPagina, Cartao, Selo, Vazio, classesBotao } from "@/components/ui/basicos";
import { exigirSessao } from "@/lib/auth";
import { celularBr, dataBr, dataHoraBr, linkWhatsApp, numeroCotacao, percentualDeBps, reais } from "@/lib/formatos";
import { hojeEmSaoPaulo } from "@/lib/motor/datas";
import { buscarNegociacao } from "@/lib/negociacoes/consultas";
import {
  NOMES_DE_TIPO,
  descricaoDoVeiculo,
  etapaPorId,
  type Cotacao,
  type Evento,
} from "@/lib/negociacoes/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { nomeDaUf } from "@/lib/ufs";

export const metadata: Metadata = { title: "Negociação" };

export default async function DetalheDaNegociacao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cotacao?: string }>;
}) {
  const { id } = await params;
  const { cotacao: recemGerada } = await searchParams;
  const sessao = await exigirSessao();
  const negociacao = await buscarNegociacao(id);
  if (!negociacao) notFound();

  const db = await criarClienteServidor();
  const [{ data: cotacoesBrutas }, { data: eventosBrutos }, { data: base }, { data: vendedor }] = await Promise.all([
    db
      .from("cotacoes")
      .select(
        "id, numero, token, negociacao_id, status, motivo, data_cotacao, valida_ate, criada_em, criada_por, plano_escolhido, plano_escolhido_nome, mensalidade_final_centavos, adesao_final_centavos, participacao_centavos, retrato",
      )
      .eq("negociacao_id", id)
      .order("criada_em", { ascending: false }),
    db
      .from("negociacao_eventos")
      .select("id, tipo, descricao, de_etapa, para_etapa, criado_em")
      .eq("negociacao_id", id)
      .order("criado_em", { ascending: false })
      .limit(40),
    db.from("bases").select("nome").eq("id", negociacao.base_id).maybeSingle(),
    db.from("perfis").select("nome").eq("id", negociacao.vendedor_id).maybeSingle(),
  ]);
  const cotacoes = (cotacoesBrutas ?? []) as Cotacao[];
  const eventos = (eventosBrutos ?? []) as Evento[];

  const hoje = hojeEmSaoPaulo();
  const etapa = etapaPorId(negociacao.etapa);
  const veiculo = descricaoDoVeiculo(negociacao);
  const ultima = cotacoes[0];
  const whatsappDoCliente = linkWhatsApp(negociacao.cliente_celular);
  const nova = recemGerada ? cotacoes.find((c) => String(c.numero) === recemGerada) : undefined;

  return (
    <div>
      <CabecalhoDaPagina
        titulo={negociacao.cliente_nome}
        descricao={
          <>
            Negociação nº {negociacao.numero} · {veiculo}
          </>
        }
      >
        <Link href={`/negociacoes/${id}/editar`} className={classesBotao("secundario")}>
          <Pencil className="h-4 w-4" /> Editar dados
        </Link>
        <Link href={`/negociacoes/${id}/cotar`} className={classesBotao("destaque")}>
          <PlusCircle className="h-4 w-4" /> {cotacoes.length ? "Nova cotação" : "Cotar"}
        </Link>
      </CabecalhoDaPagina>

      {nova ? (
        <Cartao className="mb-6 border-emerald-200 bg-emerald-50 p-4 sm:p-5">
          <div className="flex gap-3">
            {nova.status === "ok" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <CircleSlash className="mt-0.5 h-5 w-5 shrink-0 text-ambar-600" />
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-marinho-900">
                Cotação nº {numeroCotacao(nova.numero)} {nova.status === "ok" ? "gerada" : "gravada como fora da tabela"}
              </h2>
              {nova.status === "ok" ? (
                <>
                  <p className="mt-1 text-sm text-slate-700">
                    A proposta já tem link público. Mande para o cliente: ela vale até {dataBr(nova.valida_ate)}.
                  </p>
                  <div className="mt-3">
                    <AcoesDaProposta
                      destaque
                      cotacaoId={nova.id}
                      token={nova.token}
                      numero={nova.numero}
                      cliente={negociacao.cliente_nome}
                      celular={negociacao.cliente_celular}
                      veiculo={veiculo}
                      validaAte={nova.valida_ate}
                      vendedor={sessao.perfil.nome}
                    />
                  </div>
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-700">
                  {nova.retrato.mensagem}. Não há proposta para enviar; se o cliente não tiver outro veículo, marque
                  a negociação como perdida.
                </p>
              )}
            </div>
          </div>
        </Cartao>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <Cartao className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-marinho-900">Etapa no funil</h2>
              <Selo tom={etapa.tom}>{etapa.nome}</Selo>
            </div>
            <p className="mt-1 text-sm text-slate-600">{etapa.dica}. Clique numa etapa para mover.</p>
            <div className="mt-3">
              <MoverEtapa
                negociacaoId={id}
                etapa={negociacao.etapa}
                cliente={negociacao.cliente_nome}
                sugestaoDePerda={ultima?.status === "fora_da_tabela" ? "Veículo fora da tabela" : null}
              />
            </div>
            {negociacao.etapa === "perdida" && negociacao.motivo_perda ? (
              <Aviso tipo="atencao" className="mt-3">
                Motivo da perda: {negociacao.motivo_perda}
              </Aviso>
            ) : null}
          </Cartao>

          <section>
            <h2 className="mb-3 text-base font-semibold text-marinho-900">Cotações ({cotacoes.length})</h2>
            {cotacoes.length === 0 ? (
              <Vazio titulo="Nenhuma cotação ainda">
                <Link href={`/negociacoes/${id}/cotar`} className="text-marinho-600 underline">
                  Ver os planos e gerar a primeira cotação
                </Link>
              </Vazio>
            ) : (
              <ul className="space-y-3">
                {cotacoes.map((c) => {
                  const vencida = c.status === "ok" && c.valida_ate != null && c.valida_ate < hoje;
                  const r = c.retrato;
                  return (
                    <li key={c.id}>
                      <Cartao className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-marinho-900">
                            Cotação nº {numeroCotacao(c.numero)}
                            {c === ultima ? <span className="ml-2 text-xs font-normal text-slate-500">mais recente</span> : null}
                          </p>
                          {c.status === "fora_da_tabela" ? (
                            <Selo tom="ambar">Fora da tabela</Selo>
                          ) : vencida ? (
                            <Selo tom="vermelho">Vencida em {dataBr(c.valida_ate)}</Selo>
                          ) : (
                            <Selo tom="verde">Válida até {dataBr(c.valida_ate)}</Selo>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Gerada em {dataHoraBr(c.criada_em)} por {r.vendedor.nome} · data da cotação{" "}
                          {dataBr(c.data_cotacao)} · {r.tabela.nome}
                        </p>

                        {c.status === "fora_da_tabela" ? (
                          <p className="mt-3 text-sm text-slate-700">
                            {r.mensagem}. {r.veiculo.marca} {r.veiculo.modelo}, FIPE{" "}
                            {reais(r.veiculo.valor_fipe_centavos)}.
                          </p>
                        ) : (
                          <>
                            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                              {r.planos.map((p) => (
                                <li
                                  key={p.plano}
                                  className={
                                    p.selecionado
                                      ? "rounded-lg border border-marinho-300 bg-marinho-50 px-3 py-2"
                                      : "rounded-lg border border-areia-200 px-3 py-2"
                                  }
                                >
                                  <p className="flex items-center justify-between gap-2 text-sm">
                                    <span className="font-medium text-marinho-900">{p.nome}</span>
                                    {p.selecionado ? <Selo tom="azul">Escolhido</Selo> : null}
                                  </p>
                                  <p className="mt-0.5 text-lg font-semibold text-marinho-900 tabular-nums">
                                    {reais(p.mensalidade_final_centavos)}
                                    <span className="text-xs font-normal text-slate-500">/mês</span>
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    Tabela {reais(p.mensalidade_original_centavos)}
                                    {p.adicionais_centavos ? ` + adicionais ${reais(p.adicionais_centavos)}` : ""}
                                    {p.cupom_pct ? ` − cupom ${p.cupom_pct}%` : ""} · adesão{" "}
                                    {reais(p.adesao_final_centavos)}
                                  </p>
                                </li>
                              ))}
                            </ul>
                            <p className="mt-3 text-sm text-slate-700">
                              Adesão {reais(r.adesao_final_centavos ?? 0)} · participação{" "}
                              {reais(r.participacao?.valor_centavos ?? 0)}
                              {r.participacao?.tipo === "percentual" && r.participacao.bps != null
                                ? ` (${percentualDeBps(r.participacao.bps)} da FIPE)`
                                : " (fixa)"}
                              {r.cobra_rastreador ? " · exige rastreador" : ""}
                            </p>
                            <div className="mt-4 border-t border-areia-200 pt-3">
                              <AcoesDaProposta
                                cotacaoId={c.id}
                                token={c.token}
                                numero={c.numero}
                                cliente={negociacao.cliente_nome}
                                celular={negociacao.cliente_celular}
                                veiculo={veiculo}
                                validaAte={c.valida_ate}
                                vendedor={sessao.perfil.nome}
                              />
                            </div>
                          </>
                        )}
                      </Cartao>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Cliente</h2>
            <p className="mt-2 font-medium text-marinho-900">{negociacao.cliente_nome}</p>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              <li>
                {whatsappDoCliente ? (
                  <a
                    href={whatsappDoCliente}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-marinho-700 hover:underline"
                  >
                    <MessageCircle className="h-4 w-4" /> {celularBr(negociacao.cliente_celular)}
                  </a>
                ) : (
                  celularBr(negociacao.cliente_celular)
                )}
              </li>
              {negociacao.cliente_email ? (
                <li>
                  <a
                    href={`mailto:${negociacao.cliente_email}`}
                    className="inline-flex items-center gap-2 break-all text-marinho-700 hover:underline"
                  >
                    <Mail className="h-4 w-4 shrink-0" /> {negociacao.cliente_email}
                  </a>
                </li>
              ) : null}
            </ul>
          </Cartao>

          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Veículo</h2>
            <dl className="mt-2 space-y-2 text-sm">
              <Dado rotulo="Modelo" valor={`${negociacao.veiculo_marca} ${negociacao.veiculo_modelo}`} />
              <Dado rotulo="Tipo" valor={NOMES_DE_TIPO[negociacao.veiculo_tipo]} />
              <Dado rotulo="Ano" valor={negociacao.veiculo_ano ? String(negociacao.veiculo_ano) : "Não informado"} />
              <Dado rotulo="Valor FIPE" valor={reais(Number(negociacao.valor_fipe_centavos))} />
              <Dado rotulo="Circula em" valor={negociacao.uf ? nomeDaUf(negociacao.uf) : "Não informado"} />
              <Dado rotulo="Placa" valor={negociacao.veiculo_placa ?? "Não informada"} />
            </dl>
          </Cartao>

          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Responsável</h2>
            <dl className="mt-2 space-y-2 text-sm">
              <Dado rotulo="Vendedor" valor={vendedor?.nome ?? sessao.perfil.nome} />
              <Dado rotulo="Base" valor={base?.nome ?? negociacao.base_id} />
              <Dado rotulo="Criada em" valor={dataHoraBr(negociacao.criado_em)} />
            </dl>
          </Cartao>

          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Histórico</h2>
            {eventos.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">Sem registros.</p>
            ) : (
              <ol className="mt-3 space-y-3 border-l border-areia-300 pl-4">
                {eventos.map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-marinho-400 ring-2 ring-white" />
                    <p className="text-marinho-900">{e.descricao}</p>
                    <p className="text-xs text-slate-500">{dataHoraBr(e.criado_em)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Cartao>
        </aside>
      </div>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="shrink-0 text-slate-500">{rotulo}</dt>
      <dd className="text-right font-medium text-marinho-900">{valor}</dd>
    </div>
  );
}
