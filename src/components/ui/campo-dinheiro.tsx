"use client";

import { useState } from "react";
import { centavosDeTexto, centavosParaCampo, cx } from "@/lib/formatos";
import { CLASSES_ENTRADA } from "./basicos";

/**
 * Campo de valor em reais. Quem digita vê "77.829,00"; o formulário recebe o
 * valor inteiro em centavos no campo `name`. Vazio = não informado.
 */
export function CampoDinheiro({
  name,
  valorInicial,
  valor,
  aoMudar,
  obrigatorio,
  placeholder = "0,00",
  className,
  id,
  disabled,
}: {
  name?: string;
  valorInicial?: number | null;
  /** Modo controlado: o valor em centavos vem de fora. */
  valor?: number | null;
  aoMudar?: (centavos: number | null) => void;
  obrigatorio?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
}) {
  const controlado = valor !== undefined;
  const [interno, setInterno] = useState<number | null>(valorInicial ?? null);
  const centavos = controlado ? valor : interno;

  return (
    <div className={cx("relative", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
        R$
      </span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        required={obrigatorio}
        placeholder={placeholder}
        className={cx(CLASSES_ENTRADA, "pl-9 text-right tabular-nums")}
        value={centavosParaCampo(centavos)}
        onChange={(e) => {
          const texto = e.target.value;
          let novo = centavosDeTexto(texto);
          // Apagar até zerar esvazia o campo (senão "0,00" nunca sai).
          if (novo === 0 && texto.length < centavosParaCampo(centavos).length) novo = null;
          if (!controlado) setInterno(novo);
          aoMudar?.(novo);
        }}
      />
      {name ? <input type="hidden" name={name} value={centavos ?? ""} /> : null}
    </div>
  );
}
