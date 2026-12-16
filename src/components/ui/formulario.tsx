"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useTransition,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import type { AcaoDeFormulario, EstadoForm } from "@/lib/formulario";
import { Aviso, Botao } from "./basicos";

const Pendente = createContext(false);

/**
 * Formulário ligado a uma ação do servidor. Mostra o erro ou a confirmação que a
 * ação devolver e trava o botão enquanto salva. Não limpa o que foi digitado
 * quando dá erro.
 */
export function Formulario({
  acao,
  children,
  className,
  limparAoSalvar = false,
  confirmar,
  aoSalvar,
}: {
  acao: AcaoDeFormulario;
  children: ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
  /** Pergunta antes de enviar (para apagar, por exemplo). */
  confirmar?: string;
  aoSalvar?: () => void;
}) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(acao, {});
  const [emTransicao, iniciar] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const aoSalvarRef = useRef(aoSalvar);

  useEffect(() => {
    aoSalvarRef.current = aoSalvar;
  }, [aoSalvar]);

  useEffect(() => {
    if (!estado.ok) return;
    if (limparAoSalvar) form.current?.reset();
    aoSalvarRef.current?.();
  }, [estado.ok, estado.carimbo, limparAoSalvar]);

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (confirmar && !window.confirm(confirmar)) return;
    const dados = new FormData(evento.currentTarget);
    iniciar(() => enviar(dados));
  }

  return (
    <Pendente value={enviando || emTransicao}>
      <form ref={form} onSubmit={aoEnviar} className={className}>
        {children}
        {estado.erro ? <Aviso tipo="erro" className="mt-3">{estado.erro}</Aviso> : null}
        {estado.ok && !estado.erro ? <Aviso tipo="ok" className="mt-3">{estado.ok}</Aviso> : null}
      </form>
    </Pendente>
  );
}

/** Botão de enviar do formulário: mostra que está salvando e não aceita dois cliques. */
export function BotaoEnviar({
  children,
  salvando = "Salvando…",
  ...props
}: ComponentProps<typeof Botao> & { salvando?: string }) {
  const pendente = useContext(Pendente);
  return (
    <Botao type="submit" disabled={pendente || props.disabled} {...props}>
      {pendente ? salvando : children}
    </Botao>
  );
}
