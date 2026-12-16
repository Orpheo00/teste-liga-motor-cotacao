import type { Metadata } from "next";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { Funil, type CartaoDoFunil } from "@/components/negociacoes/funil";
import { CabecalhoDaPagina, Vazio, classesBotao } from "@/components/ui/basicos";
import { exigirSessao } from "@/lib/auth";
import { descricaoDoVeiculo, type Etapa } from "@/lib/negociacoes/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Funil" };

interface LinhaDoFunil {
  id: string;
  numero: number;
  cliente_nome: string;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano: number | null;
  veiculo_placa: string | null;
  etapa: Etapa;
  motivo_perda: string | null;
  atualizado_em: string;
  vendedor: { nome: string } | null;
  cotacoes: {
    numero: number;
    status: string;
    plano_escolhido_nome: string | null;
    mensalidade_final_centavos: number | null;
    criada_em: string;
  }[];
}

export default async function PaginaDoFunil() {
  const sessao = await exigirSessao();
  const db = await criarClienteServidor();
  // O RLS já filtra: vendedor recebe só as dele, administrador recebe todas.
  const { data, error } = await db
    .from("negociacoes")
    .select(
      "id, numero, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_placa, etapa, motivo_perda, atualizado_em, vendedor:perfis!negociacoes_vendedor_id_fkey(nome), cotacoes(numero, status, plano_escolhido_nome, mensalidade_final_centavos, criada_em)",
    )
    .order("atualizado_em", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Não foi possível carregar o funil: ${error.message}`);

  const cartoes: CartaoDoFunil[] = ((data ?? []) as unknown as LinhaDoFunil[]).map((n) => {
    const ultima = [...n.cotacoes].sort((a, b) => b.criada_em.localeCompare(a.criada_em))[0];
    return {
      id: n.id,
      numero: n.numero,
      cliente: n.cliente_nome,
      veiculo: descricaoDoVeiculo(n),
      placa: n.veiculo_placa,
      etapa: n.etapa,
      motivoPerda: n.motivo_perda,
      vendedor: n.vendedor?.nome ?? null,
      atualizadoEm: n.atualizado_em,
      cotacao: ultima
        ? {
            numero: ultima.numero,
            fora: ultima.status === "fora_da_tabela",
            plano: ultima.plano_escolhido_nome,
            mensalidadeCentavos: ultima.mensalidade_final_centavos,
          }
        : null,
    };
  });

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Funil"
        descricao={sessao.admin ? "Negociações de todos os vendedores." : "Suas negociações, por etapa."}
      >
        <Link href="/negociacoes/nova" className={classesBotao("destaque")}>
          <PlusCircle className="h-4 w-4" /> Nova negociação
        </Link>
      </CabecalhoDaPagina>

      {cartoes.length === 0 ? (
        <Vazio titulo="Nenhuma negociação ainda">
          <Link href="/negociacoes/nova" className="text-marinho-600 underline">
            Cadastre o primeiro cliente e gere uma cotação
          </Link>
        </Vazio>
      ) : (
        <Funil cartoes={cartoes} mostrarVendedor={sessao.admin} />
      )}
    </div>
  );
}
