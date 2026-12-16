import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Cotador } from "@/components/negociacoes/cotador";
import { CabecalhoDaPagina, Cartao, classesBotao } from "@/components/ui/basicos";
import { contextoDaCotacao, prepararCotacao } from "@/lib/cotacao/servico";
import { reais } from "@/lib/formatos";
import { hojeEmSaoPaulo } from "@/lib/motor/datas";
import { basesParaEscolher, ehUuid } from "@/lib/negociacoes/consultas";
import { NOMES_DE_TIPO, descricaoDoVeiculo } from "@/lib/negociacoes/tipos";
import { nomeDaUf } from "@/lib/ufs";

export const metadata: Metadata = { title: "Cotar" };

export default async function CotarNegociacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const preparada = await prepararCotacao(id, {});
  if (!preparada) notFound();
  const { negociacao, entrada, catalogo, resultado } = preparada;
  const bases = await basesParaEscolher();

  return (
    <div>
      <CabecalhoDaPagina titulo="Cotar" descricao={`Negociação de ${negociacao.cliente_nome}`}>
        <Link href={`/negociacoes/${id}`} className={classesBotao("secundario")}>
          Ver negociação
        </Link>
      </CabecalhoDaPagina>

      <Cartao className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="truncate font-semibold text-marinho-900">{descricaoDoVeiculo(negociacao)}</p>
          <p className="mt-0.5 text-sm text-slate-600">
            {NOMES_DE_TIPO[negociacao.veiculo_tipo]} · FIPE {reais(Number(negociacao.valor_fipe_centavos))} ·{" "}
            {negociacao.uf ? `circula em ${nomeDaUf(negociacao.uf)}` : "estado não informado"}
            {negociacao.veiculo_placa ? ` · placa ${negociacao.veiculo_placa}` : ""}
          </p>
        </div>
        <Link href={`/negociacoes/${id}/editar?depois=cotar`} className={classesBotao("fantasma", "sm")}>
          <Pencil className="h-3.5 w-3.5" /> Editar dados
        </Link>
      </Cartao>

      <Cotador
        negociacaoId={id}
        hoje={hojeEmSaoPaulo()}
        bases={bases}
        previaInicial={{
          ok: true,
          data: entrada.data,
          base: entrada.base,
          resultado,
          contexto: contextoDaCotacao(catalogo, entrada, resultado),
        }}
      />
    </div>
  );
}
