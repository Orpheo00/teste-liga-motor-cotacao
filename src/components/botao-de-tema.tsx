"use client";

import { Moon, Sun } from "lucide-react";
import { useTransition } from "react";
import { salvarTema } from "@/app/acoes-tema";
import { cx } from "@/lib/formatos";

const ESTILOS = {
  /** Linha do menu lateral (fundo sempre escuro). */
  menu: "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-marca-100 hover:bg-white/5 hover:text-white",
  /** Botão redondo sobre fundo escuro (cabeçalho da proposta, barra do celular). */
  sobreEscuro: "inline-flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/10",
  /** Botão redondo sobre o fundo da página. */
  solto:
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutro-300 bg-superficie text-marca-800 hover:bg-neutro-100",
} as const;

/**
 * Alterna entre modo claro e escuro.
 *
 * A cor muda na hora, trocando o atributo `data-tema` do <html>; a gravação da
 * escolha vai em segundo plano. O ícone e o texto certos são escolhidos pelo
 * CSS a partir desse atributo (classes `so-no-claro` e `so-no-escuro`), então
 * o botão não guarda estado e não diverge do que o servidor entregou.
 */
export function BotaoDeTema({ estilo = "solto", className }: { estilo?: keyof typeof ESTILOS; className?: string }) {
  const [, iniciar] = useTransition();

  function alternar() {
    const raiz = document.documentElement;
    const novo = raiz.dataset.tema === "escuro" ? "claro" : "escuro";
    raiz.dataset.tema = novo;
    iniciar(() => salvarTema(novo));
  }

  const comTexto = estilo === "menu";
  const corDoIcone = comTexto ? "h-4 w-4 text-marca-300" : "h-4 w-4";

  return (
    <button
      type="button"
      onClick={alternar}
      className={cx("nao-imprimir", ESTILOS[estilo], className)}
      aria-label={comTexto ? undefined : "Alternar entre modo claro e escuro"}
      title={comTexto ? undefined : "Alternar entre modo claro e escuro"}
    >
      <Moon className={cx(corDoIcone, "so-no-claro")} aria-hidden />
      <Sun className={cx(corDoIcone, "so-no-escuro")} aria-hidden />
      {comTexto ? (
        <>
          <span className="so-no-claro">Modo escuro</span>
          <span className="so-no-escuro">Modo claro</span>
        </>
      ) : null}
    </button>
  );
}
