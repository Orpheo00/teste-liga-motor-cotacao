import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Botao, CabecalhoDaPagina, Cartao, Entrada, Selecao, Selo, Vazio, classesBotao } from "@/components/ui/basicos";
import { exigirSessao } from "@/lib/auth";
import type { Retrato } from "@/lib/cotacao/retrato";
import { dataBr, dataHoraBr, numeroCotacao, reais } from "@/lib/formatos";
import { hojeEmSaoPaulo } from "@/lib/motor/datas";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Cotações" };

interface Linha {
  id: string;
  numero: number;
  token: string;
  negociacao_id: string;
  status: "ok" | "fora_da_tabela";
  data_cotacao: string;
  valida_ate: string | null;
  criada_em: string;
  plano_escolhido_nome: string | null;
  mensalidade_final_centavos: number | null;
  retrato: Retrato;
}

const SITUACOES = [
  { id: "", nome: "Todas" },
  { id: "validas", nome: "Válidas" },
  { id: "vencidas", nome: "Vencidas" },
  { id: "fora", nome: "Fora da tabela" },
];

export default async function HistoricoDeCotacoes({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; situacao?: string }>;
}) {
  const { q = "", situacao = "" } = await searchParams;
  const sessao = await exigirSessao();
  const db = await criarClienteServidor();
  const hoje = hojeEmSaoPaulo();

  let consulta = db
    .from("cotacoes")
    .select(
      "id, numero, token, negociacao_id, status, data_cotacao, valida_ate, criada_em, plano_escolhido_nome, mensalidade_final_centavos, retrato",
    )
    .order("numero", { ascending: false })
    .limit(300);
  if (situacao === "fora") consulta = consulta.eq("status", "fora_da_tabela");
  if (situacao === "validas") consulta = consulta.eq("status", "ok").gte("valida_ate", hoje);
  if (situacao === "vencidas") consulta = consulta.eq("status", "ok").lt("valida_ate", hoje);

  const { data, error } = await consulta;
  if (error) throw new Error(`Não foi possível carregar as cotações: ${error.message}`);

  const termo = q.trim().toLowerCase();
  const cotacoes = ((data ?? []) as Linha[]).filter((c) => {
    if (!termo) return true;
    const r = c.retrato;
    return [r.cliente.nome, r.veiculo.marca, r.veiculo.modelo, r.veiculo.placa ?? "", String(c.numero), r.vendedor.nome]
      .join(" ")
      .toLowerCase()
      .includes(termo);
  });

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Cotações"
        descricao={
          sessao.admin
            ? "Histórico de todas as cotações, com a proposta de cada uma."
            : "Histórico das suas cotações, com a proposta de cada uma."
        }
      />

      <form className="mb-4 flex flex-wrap items-end gap-2" method="get">
        <label className="w-full max-w-xs">
          <span className="sr-only">Buscar</span>
          <Entrada name="q" defaultValue={q} placeholder="Cliente, veículo, placa ou número" />
        </label>
        <label>
          <span className="sr-only">Situação</span>
          <Selecao name="situacao" defaultValue={situacao} className="w-44">
            {SITUACOES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Selecao>
        </label>
        <Botao type="submit" variante="secundario">
          Filtrar
        </Botao>
        {q || situacao ? (
          <Link href="/cotacoes" className={classesBotao("fantasma")}>
            Limpar
          </Link>
        ) : null}
      </form>

      {cotacoes.length === 0 ? (
        <Vazio titulo={q || situacao ? "Nenhuma cotação com esse filtro" : "Nenhuma cotação ainda"}>
          As cotações aparecem aqui assim que são geradas numa negociação.
        </Vazio>
      ) : (
        <>
          {/* Computador: tabela */}
          <Cartao className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-areia-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Nº</th>
                  <th className="px-4 py-3 font-medium">Cliente e veículo</th>
                  <th className="px-4 py-3 font-medium">Plano</th>
                  <th className="px-4 py-3 text-right font-medium">Mensalidade</th>
                  <th className="px-4 py-3 font-medium">Situação</th>
                  <th className="px-4 py-3 font-medium">Proposta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-areia-100">
                {cotacoes.map((c) => (
                  <tr key={c.id} className="align-top">
                    <td className="px-4 py-3 font-medium text-marinho-900 tabular-nums">
                      {numeroCotacao(c.numero)}
                      <span className="block text-xs font-normal text-slate-500">{dataHoraBr(c.criada_em)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/negociacoes/${c.negociacao_id}`} className="font-medium text-marinho-900 hover:underline">
                        {c.retrato.cliente.nome}
                      </Link>
                      <span className="block text-xs text-slate-600">
                        {c.retrato.veiculo.marca} {c.retrato.veiculo.modelo} · FIPE{" "}
                        {reais(c.retrato.veiculo.valor_fipe_centavos)}
                      </span>
                      {sessao.admin ? (
                        <span className="block text-xs text-slate-400">por {c.retrato.vendedor.nome}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {c.status === "fora_da_tabela" ? "—" : (c.plano_escolhido_nome ?? "A escolher")}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-marinho-900 tabular-nums">
                      {c.mensalidade_final_centavos != null ? reais(c.mensalidade_final_centavos) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Situacao cotacao={c} hoje={hoje} />
                    </td>
                    <td className="px-4 py-3">
                      {c.status === "ok" ? (
                        <a
                          href={`/p/${c.token}`}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex items-center gap-1 text-marinho-600 hover:underline"
                        >
                          Abrir <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-500">{c.retrato.mensagem}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>

          {/* Celular: cartões */}
          <ul className="space-y-2 md:hidden">
            {cotacoes.map((c) => (
              <li key={c.id}>
                <Cartao className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/negociacoes/${c.negociacao_id}`} className="min-w-0">
                      <p className="truncate text-sm font-semibold text-marinho-900">{c.retrato.cliente.nome}</p>
                      <p className="text-xs text-slate-600">
                        nº {numeroCotacao(c.numero)} · {dataBr(c.data_cotacao)}
                      </p>
                    </Link>
                    <Situacao cotacao={c} hoje={hoje} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {c.retrato.veiculo.marca} {c.retrato.veiculo.modelo}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                    {c.status === "ok" ? (
                      <>
                        <span className="text-slate-700">
                          {c.plano_escolhido_nome ?? "Plano a escolher"}
                          {c.mensalidade_final_centavos != null ? (
                            <strong className="ml-1 text-marinho-900 tabular-nums">
                              {reais(c.mensalidade_final_centavos)}
                            </strong>
                          ) : null}
                        </span>
                        <a
                          href={`/p/${c.token}`}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex items-center gap-1 text-marinho-600"
                        >
                          Proposta <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    ) : (
                      <span className="text-xs text-slate-600">{c.retrato.mensagem}</span>
                    )}
                  </div>
                </Cartao>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Situacao({ cotacao, hoje }: { cotacao: Linha; hoje: string }) {
  if (cotacao.status === "fora_da_tabela") return <Selo tom="ambar">Fora da tabela</Selo>;
  if (cotacao.valida_ate && cotacao.valida_ate < hoje) return <Selo tom="vermelho">Vencida</Selo>;
  return <Selo tom="verde">Até {dataBr(cotacao.valida_ate)}</Selo>;
}
