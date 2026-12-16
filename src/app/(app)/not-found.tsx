import { LinkBotao } from "@/components/ui/basicos";

// Aparece quando o registro não existe ou não é do usuário (o banco não devolve
// linhas de outro vendedor, então os dois casos são iguais de propósito).
export default function NaoEncontrado() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="font-display text-2xl font-semibold text-marinho-900">Não encontramos essa página</h1>
      <p className="mt-2 text-sm text-slate-600">
        O registro pode ter sido apagado ou pertencer a outro vendedor. Confira o endereço ou volte para o funil.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <LinkBotao href="/negociacoes">Ir para o funil</LinkBotao>
        <LinkBotao href="/" variante="secundario">
          Voltar ao início
        </LinkBotao>
      </div>
    </div>
  );
}
