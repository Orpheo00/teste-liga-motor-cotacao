import { Logo } from "@/components/logo";

export default function PropostaNaoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <Logo />
      <div>
        <h1 className="text-xl font-semibold text-marinho-900">Proposta não encontrada</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600">
          Confira se o link está completo. Se o problema continuar, peça um novo link a quem enviou a proposta.
        </p>
      </div>
    </main>
  );
}
