"use client";

import { useState } from "react";
import { AreaDeTexto, Aviso, Botao } from "@/components/ui/basicos";

const MOTIVOS_COMUNS = [
  "Achou o valor alto",
  "Fechou com outra empresa",
  "Veículo fora da tabela",
  "Cliente não respondeu mais",
  "Desistiu da proteção",
];

/** Perder uma negociação pede o motivo: é o que a gestão olha depois. */
export function DialogoDePerda({
  cliente,
  sugestao,
  salvando,
  erro,
  aoConfirmar,
  aoFechar,
}: {
  cliente: string;
  sugestao?: string | null;
  salvando?: boolean;
  erro?: string | null;
  aoConfirmar: (motivo: string) => void;
  aoFechar: () => void;
}) {
  const [motivo, setMotivo] = useState(sugestao ?? "");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-perda">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-marca-950/55" onClick={aoFechar} />
      <form
        className="relative w-full max-w-md rounded-t-2xl bg-superficie p-5 shadow-xl sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          aoConfirmar(motivo);
        }}
      >
        <h2 id="titulo-perda" className="text-lg font-semibold text-marca-900">
          Marcar como perdida
        </h2>
        <p className="mt-1 text-sm text-slate-600">Por que a negociação de {cliente} não vai fechar?</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {MOTIVOS_COMUNS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMotivo(m)}
              className="rounded-full border border-neutro-300 px-3 py-1 text-xs text-marca-800 hover:bg-neutro-100"
            >
              {m}
            </button>
          ))}
        </div>

        <AreaDeTexto
          className="mt-3"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Escreva o motivo"
          maxLength={300}
          required
          autoFocus
        />
        {erro ? <Aviso tipo="erro" className="mt-3">{erro}</Aviso> : null}

        <div className="mt-4 flex justify-end gap-2">
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" variante="perigo" disabled={salvando || motivo.trim().length < 3}>
            {salvando ? "Salvando…" : "Marcar como perdida"}
          </Botao>
        </div>
      </form>
    </div>
  );
}
