"use client";

import { useState, useTransition } from "react";
import { moverEtapa } from "@/app/(app)/negociacoes/acoes-funil";
import { Aviso } from "@/components/ui/basicos";
import { cx } from "@/lib/formatos";
import { ETAPAS, type Etapa } from "@/lib/negociacoes/tipos";
import { DialogoDePerda } from "./dialogo-de-perda";

/** As etapas do funil como uma trilha: clicar numa etapa move a negociação para ela. */
export function MoverEtapa({
  negociacaoId,
  etapa,
  cliente,
  sugestaoDePerda,
}: {
  negociacaoId: string;
  etapa: Etapa;
  cliente: string;
  sugestaoDePerda?: string | null;
}) {
  const [movendo, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [perdendo, setPerdendo] = useState(false);

  function mover(para: Etapa, motivo?: string) {
    setErro(null);
    iniciar(async () => {
      const r = await moverEtapa(negociacaoId, para, motivo);
      if (r.erro) setErro(r.erro);
      else setPerdendo(false);
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Etapa do funil">
        {ETAPAS.map((e) => {
          const atual = e.id === etapa;
          return (
            <button
              key={e.id}
              type="button"
              disabled={movendo || atual}
              aria-pressed={atual}
              title={atual ? "Etapa atual" : `Mover para ${e.nome}`}
              onClick={() => (e.id === "perdida" ? setPerdendo(true) : mover(e.id))}
              className={cx(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                atual
                  ? e.id === "perdida"
                    ? "border-red-700 bg-red-700 text-white"
                    : e.id === "venda"
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-marca-900 bg-marca-900 text-sobre-marca"
                  : "border-neutro-300 bg-superficie text-marca-800 hover:bg-neutro-100 disabled:opacity-60",
              )}
            >
              {e.nome}
            </button>
          );
        })}
      </div>
      {erro && !perdendo ? <Aviso tipo="erro" className="mt-2">{erro}</Aviso> : null}
      {perdendo ? (
        <DialogoDePerda
          cliente={cliente}
          sugestao={sugestaoDePerda}
          salvando={movendo}
          erro={erro}
          aoConfirmar={(motivo) => mover("perdida", motivo)}
          aoFechar={() => {
            setPerdendo(false);
            setErro(null);
          }}
        />
      ) : null}
    </div>
  );
}
