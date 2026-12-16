import { Logo } from "@/components/logo";
import { LinkBotao } from "@/components/ui/basicos";
import { MARCA } from "@/lib/marca";

export const metadata = { title: `Página não encontrada · ${MARCA.nome}` };

export default function PaginaNaoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <Logo />
      <div>
        <h1 className="text-xl font-semibold text-marca-900">Página não encontrada</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600">Confira se o endereço está completo.</p>
      </div>
      <LinkBotao href="/">Voltar ao início</LinkBotao>
    </main>
  );
}
