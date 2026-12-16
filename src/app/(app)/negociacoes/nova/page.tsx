import type { Metadata } from "next";
import { FormularioNegociacao } from "@/components/negociacoes/formulario-negociacao";
import { Aviso, CabecalhoDaPagina } from "@/components/ui/basicos";
import { exigirSessao } from "@/lib/auth";
import { basesParaEscolher } from "@/lib/negociacoes/consultas";
import { criarNegociacao } from "../acoes";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function NovaNegociacao() {
  const sessao = await exigirSessao();
  const bases = await basesParaEscolher();

  return (
    <div className="mx-auto max-w-3xl">
      <CabecalhoDaPagina
        titulo="Nova negociação"
        descricao="Cadastre o cliente e o veículo. No próximo passo você vê os planos e gera a cotação."
      />
      {!sessao.admin && !sessao.perfil.base_id ? (
        <Aviso tipo="atencao" className="mb-4">
          Seu usuário ainda não está ligado a uma base. Peça ao administrador para definir antes de cotar.
        </Aviso>
      ) : null}
      <FormularioNegociacao
        acao={criarNegociacao}
        bases={bases}
        baseInicial={sessao.perfil.base_id}
        depois="cotar"
        rotuloDoBotao="Salvar e ver os planos"
      />
    </div>
  );
}
