"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition, type DragEvent } from "react";
import { Search } from "lucide-react";
import { moverEtapa } from "@/app/(app)/negociacoes/acoes-funil";
import { Aviso, Entrada, Selo } from "@/components/ui/basicos";
import { cx, dataBr, numeroCotacao, reais } from "@/lib/formatos";
import { ETAPAS, type Etapa } from "@/lib/negociacoes/tipos";
import { DialogoDePerda } from "./dialogo-de-perda";

export interface CartaoDoFunil {
  id: string;
  numero: number;
  cliente: string;
  veiculo: string;
  placa: string | null;
  etapa: Etapa;
  motivoPerda: string | null;
  vendedor: string | null;
  atualizadoEm: string;
  cotacao: {
    numero: number;
    fora: boolean;
    plano: string | null;
    mensalidadeCentavos: number | null;
  } | null;
}

/**
 * O funil: uma coluna por etapa. No computador dá para arrastar o cartão; em
 * qualquer tela, o "Mover para" do cartão faz o mesmo.
 */
export function Funil({ cartoes, mostrarVendedor }: { cartoes: CartaoDoFunil[]; mostrarVendedor: boolean }) {
  const [lista, moverNaTela] = useOptimistic(
    cartoes,
    (estado: CartaoDoFunil[], mudanca: { id: string; etapa: Etapa }) =>
      estado.map((c) => (c.id === mudanca.id ? { ...c, etapa: mudanca.etapa } : c)),
  );
  const [, iniciar] = useTransition();
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<Etapa>("novo_lead");
  const [sobre, setSobre] = useState<Etapa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [perdendo, setPerdendo] = useState<CartaoDoFunil | null>(null);
  const [salvandoPerda, setSalvandoPerda] = useState(false);

  function mover(cartao: CartaoDoFunil, para: Etapa, motivo?: string) {
    if (cartao.etapa === para) return;
    if (para === "perdida" && motivo === undefined) {
      setErro(null);
      setPerdendo(cartao);
      return;
    }
    setErro(null);
    if (para === "perdida") setSalvandoPerda(true);
    iniciar(async () => {
      moverNaTela({ id: cartao.id, etapa: para });
      const r = await moverEtapa(cartao.id, para, motivo);
      setSalvandoPerda(false);
      if (r.erro) setErro(r.erro);
      else setPerdendo(null);
    });
  }

  function soltar(evento: DragEvent, etapa: Etapa) {
    evento.preventDefault();
    setSobre(null);
    const cartao = lista.find((c) => c.id === evento.dataTransfer.getData("text/plain"));
    if (cartao) mover(cartao, etapa);
  }

  const termo = busca.trim().toLowerCase();
  const visiveis = termo
    ? lista.filter((c) =>
        [c.cliente, c.veiculo, c.placa ?? "", c.vendedor ?? "", String(c.numero)].some((t) =>
          t.toLowerCase().includes(termo),
        ),
      )
    : lista;
  const daEtapa = (etapa: Etapa) => visiveis.filter((c) => c.etapa === etapa);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <Entrada
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por cliente, veículo ou placa"
            className="pl-9"
            aria-label="Buscar negociação"
          />
        </div>
        <p className="hidden text-xs text-slate-500 lg:block">Arraste um cartão para mudar de etapa.</p>
      </div>

      {erro && !perdendo ? <Aviso tipo="erro" className="mb-4">{erro}</Aviso> : null}

      {/* Celular: uma etapa por vez */}
      <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden" role="tablist" aria-label="Etapas">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            type="button"
            role="tab"
            aria-selected={aba === e.id}
            onClick={() => setAba(e.id)}
            className={cx(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium",
              aba === e.id
                ? "border-marinho-900 bg-marinho-900 text-white"
                : "border-areia-300 bg-white text-marinho-800",
            )}
          >
            {e.nome} <span className="opacity-70">{daEtapa(e.id).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        {ETAPAS.map((etapa) => {
          const cartoesDaEtapa = daEtapa(etapa.id);
          return (
            <section
              key={etapa.id}
              aria-label={etapa.nome}
              onDragOver={(e) => {
                e.preventDefault();
                setSobre(etapa.id);
              }}
              onDragLeave={() => setSobre((s) => (s === etapa.id ? null : s))}
              onDrop={(e) => soltar(e, etapa.id)}
              className={cx(
                "min-h-40 rounded-xl border bg-areia-100/70 p-2 transition-colors",
                sobre === etapa.id ? "border-ambar-500 bg-ambar-50" : "border-areia-200",
                aba === etapa.id ? "block" : "hidden lg:block",
              )}
            >
              <header className="flex items-center justify-between px-2 py-1.5">
                <h2 className="text-sm font-semibold text-marinho-900">{etapa.nome}</h2>
                <Selo tom={etapa.tom}>{cartoesDaEtapa.length}</Selo>
              </header>
              <ul className="space-y-2">
                {cartoesDaEtapa.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", c.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="cursor-grab rounded-lg border border-areia-200 bg-white p-3 shadow-sm active:cursor-grabbing"
                  >
                    <Link href={`/negociacoes/${c.id}`} className="block hover:underline">
                      <p className="truncate text-sm font-semibold text-marinho-900">{c.cliente}</p>
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{c.veiculo}</p>
                    {c.cotacao ? (
                      <p className="mt-2 text-xs text-slate-700">
                        {c.cotacao.fora ? (
                          <span className="text-ambar-700">Fora da tabela</span>
                        ) : c.cotacao.mensalidadeCentavos != null ? (
                          <>
                            <strong className="text-marinho-900 tabular-nums">{reais(c.cotacao.mensalidadeCentavos)}</strong>
                            /mês · {c.cotacao.plano}
                          </>
                        ) : (
                          "Planos enviados para o cliente escolher"
                        )}{" "}
                        <span className="text-slate-400">· nº {numeroCotacao(c.cotacao.numero)}</span>
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">Sem cotação</p>
                    )}
                    {c.etapa === "perdida" && c.motivoPerda ? (
                      <p className="mt-1 line-clamp-2 text-xs text-red-700">{c.motivoPerda}</p>
                    ) : null}
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-areia-100 pt-2">
                      <span className="min-w-0 text-[11px] leading-tight text-slate-400">
                        {mostrarVendedor && c.vendedor ? `${c.vendedor} · ` : ""}
                        {dataBr(c.atualizadoEm)}
                      </span>
                      <select
                        aria-label={`Mover ${c.cliente} para outra etapa`}
                        value={c.etapa}
                        onChange={(e) => mover(c, e.target.value as Etapa)}
                        className="h-7 w-[7.25rem] shrink-0 rounded-md border border-areia-300 bg-white px-1.5 text-xs text-marinho-800"
                      >
                        {ETAPAS.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.id === c.etapa ? e.nome : `Mover: ${e.nome}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
              {cartoesDaEtapa.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-slate-400">
                  {termo ? "Nada encontrado" : "Nenhuma negociação"}
                </p>
              ) : null}
            </section>
          );
        })}
      </div>

      {perdendo ? (
        <DialogoDePerda
          cliente={perdendo.cliente}
          sugestao={perdendo.cotacao?.fora ? "Veículo fora da tabela" : null}
          salvando={salvandoPerda}
          erro={erro}
          aoConfirmar={(motivo) => mover(perdendo, "perdida", motivo)}
          aoFechar={() => {
            setPerdendo(null);
            setErro(null);
          }}
        />
      ) : null}
    </div>
  );
}
