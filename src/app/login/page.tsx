import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BotaoDeTema } from "@/components/botao-de-tema";
import { Logo } from "@/components/logo";
import { Campo, Entrada } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { obterSessao } from "@/lib/auth";
import { MARCA } from "@/lib/marca";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { entrar } from "./acoes";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaDeLogin({
  searchParams,
}: {
  searchParams: Promise<{ voltar?: string }>;
}) {
  const { voltar } = await searchParams;
  if (supabaseConfigurado() && (await obterSessao())) redirect("/");

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-casco p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="absolute -top-40 -right-40 h-[38rem] w-[38rem] rounded-full bg-destaque-500/15 blur-3xl"
        />
        <Logo claro />
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">{MARCA.lema}</h1>
          <p className="mt-4 text-marca-200">
            Do primeiro contato à proposta no WhatsApp do cliente: cote com as tabelas vigentes,
            ajuste o plano e acompanhe cada negociação no funil.
          </p>
        </div>
        <p className="relative text-xs text-marca-300">{MARCA.nomeCompleto} · área do time comercial</p>
      </section>

      <section className="relative flex items-center justify-center p-6 sm:p-10">
        <BotaoDeTema className="absolute top-4 right-4" />
        <div className="w-full max-w-sm">
          <Logo className="lg:hidden" />
          <h2 className="mt-8 text-2xl font-semibold tracking-tight text-marca-900 lg:mt-0">Entrar</h2>
          <p className="mt-1 text-sm text-slate-600">Use o e-mail e a senha do seu cadastro.</p>

          <Formulario acao={entrar} className="mt-6 space-y-4">
            <input type="hidden" name="voltar" value={voltar ?? ""} />
            <Campo rotulo="E-mail">
              <Entrada type="email" name="email" autoComplete="username" required autoFocus />
            </Campo>
            <Campo rotulo="Senha">
              <Entrada type="password" name="senha" autoComplete="current-password" required />
            </Campo>
            <BotaoEnviar tamanho="lg" className="w-full" salvando="Entrando…">
              Entrar
            </BotaoEnviar>
          </Formulario>
        </div>
      </section>
    </main>
  );
}
