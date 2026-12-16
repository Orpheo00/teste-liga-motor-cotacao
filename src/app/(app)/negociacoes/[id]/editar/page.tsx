import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioNegociacao } from "@/components/negociacoes/formulario-negociacao";
import { CabecalhoDaPagina, classesBotao } from "@/components/ui/basicos";
import { basesParaEscolher, buscarNegociacao } from "@/lib/negociacoes/consultas";
import { atualizarNegociacao } from "../../acoes";

export const metadata: Metadata = { title: "Editar negociação" };

export default async function EditarNegociacao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ depois?: string }>;
}) {
  const { id } = await params;
  const { depois } = await searchParams;
  const negociacao = await buscarNegociacao(id);
  if (!negociacao) notFound();
  const bases = await basesParaEscolher();
  const voltaParaCotar = depois === "cotar";

  return (
    <div className="mx-auto max-w-3xl">
      <CabecalhoDaPagina
        titulo="Editar cliente e veículo"
        descricao="As cotações já geradas não mudam: elas guardam os dados de quando foram feitas."
      >
        <Link
          href={voltaParaCotar ? `/negociacoes/${id}/cotar` : `/negociacoes/${id}`}
          className={classesBotao("secundario")}
        >
          Cancelar
        </Link>
      </CabecalhoDaPagina>
      <FormularioNegociacao
        acao={atualizarNegociacao.bind(null, id)}
        inicial={negociacao}
        bases={bases}
        depois={voltaParaCotar ? "cotar" : "detalhe"}
        rotuloDoBotao={voltaParaCotar ? "Salvar e voltar para os planos" : "Salvar alterações"}
      />
    </div>
  );
}
