"use client";

import { useState, useTransition } from "react";
import { simularCotacao } from "@/app/(app)/configuracao/conferencia/acoes";
import { AreaDeTexto, Aviso, Botao } from "@/components/ui/basicos";

/** Cola-se a entrada de um caso em JSON e vê-se o que o motor responde. */
export function Simulador({ exemplo }: { exemplo: string }) {
  const [texto, setTexto] = useState(exemplo);
  const [retorno, setRetorno] = useState<{ erro?: string; resultado?: unknown } | null>(null);
  const [calculando, iniciar] = useTransition();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <label htmlFor="entrada-do-simulador" className="mb-1.5 block text-sm font-medium text-cola-900">
          Entrada (JSON)
        </label>
        <AreaDeTexto
          id="entrada-do-simulador"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          spellCheck={false}
          className="min-h-72 font-mono text-xs"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Botao
            disabled={calculando || !texto.trim()}
            onClick={() => iniciar(async () => setRetorno(await simularCotacao(texto)))}
          >
            {calculando ? "Calculando…" : "Calcular"}
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              setTexto(exemplo);
              setRetorno(null);
            }}
          >
            Voltar ao exemplo
          </Botao>
        </div>
      </div>
      <div className="min-w-0">
        <p className="mb-1.5 text-sm font-medium text-cola-900">Resultado do motor</p>
        {retorno?.erro ? <Aviso tipo="erro">{retorno.erro}</Aviso> : null}
        {retorno?.resultado ? (
          <pre className="max-h-[32rem] overflow-auto rounded-lg border border-pessego-200 bg-pessego-50 p-3 text-xs">
            {JSON.stringify(retorno.resultado, null, 2)}
          </pre>
        ) : null}
        {!retorno ? (
          <p className="rounded-lg border border-dashed border-pessego-300 px-3 py-6 text-center text-sm text-slate-500">
            O resultado aparece aqui, com os valores em centavos.
          </p>
        ) : null}
      </div>
    </div>
  );
}
