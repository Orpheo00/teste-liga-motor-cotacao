import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditorDeComposicao, type ComposicaoDoPlano } from "@/components/configuracao/editor-de-composicao";
import { Aviso, CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao, classesBotao } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { cx } from "@/lib/formatos";
import type { TipoVeiculo } from "@/lib/motor/tipos";
import { NOMES_DE_TIPO } from "@/lib/negociacoes/tipos";
import { apagarPlano, salvarPlano } from "../acoes";

export const metadata: Metadata = { title: "Editar plano" };

export default async function EditarPlano({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ regional?: string }>;
}) {
  const { id } = await params;
  const { regional: regionalPedida } = await searchParams;
  const { db } = await comoAdmin();

  const [{ data: plano }, { data: regionais }, { data: atendidas }, { data: itens }, { data: extras }, { data: servicos }, { data: adicionais }] =
    await Promise.all([
      db.from("planos").select("id, nome, descricao, tipo_veiculo, ordem").eq("id", id).maybeSingle(),
      db.from("regionais").select("id, nome").order("nome"),
      db.from("plano_regionais").select("regional_id").eq("plano_id", id),
      db
        .from("plano_servicos")
        .select("regional_id, servico_id, detalhe, posicao")
        .eq("plano_id", id)
        .order("posicao")
        .order("servico_id"),
      db
        .from("plano_adicionais")
        .select("regional_id, adicional_id, preco_centavos, posicao")
        .eq("plano_id", id)
        .order("posicao")
        .order("adicional_id"),
      db.from("servicos").select("id, nome").order("nome"),
      db.from("adicionais").select("id, nome, preco_centavos").order("nome"),
    ]);
  if (!plano) notFound();

  const todas = regionais ?? [];
  const idsAtendidas = (atendidas ?? []).map((a) => a.regional_id);
  const composicaoDe = (regional: string): ComposicaoDoPlano => ({
    servicos: (itens ?? [])
      .filter((i) => i.regional_id === regional)
      .map((i) => ({ servico: i.servico_id, detalhe: i.detalhe })),
    adicionais: (extras ?? [])
      .filter((e) => e.regional_id === regional)
      .map((e) => ({ adicional: e.adicional_id, preco_centavos: e.preco_centavos })),
  });

  const atual =
    todas.find((r) => r.id === regionalPedida) ?? todas.find((r) => idsAtendidas.includes(r.id)) ?? todas[0];
  const composicaoAtual = atual ? composicaoDe(atual.id) : null;

  return (
    <div>
      <CabecalhoDaPagina titulo={plano.nome} descricao={`Plano · id: ${plano.id}`}>
        <Link href="/configuracao/planos" className={classesBotao("secundario")}>
          Voltar para os planos
        </Link>
      </CabecalhoDaPagina>

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-4">
          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Dados do plano</h2>
            <Formulario acao={salvarPlano.bind(null, plano.id)} className="mt-3">
              <div className="space-y-3">
                <Campo rotulo="Nome">
                  <Entrada name="nome" defaultValue={plano.nome} required />
                </Campo>
                <Campo rotulo="Descrição" dica="Aparece embaixo do nome, na cotação e na proposta.">
                  <Entrada name="descricao" defaultValue={plano.descricao ?? ""} />
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Tipo de veículo">
                    <Selecao name="tipo_veiculo" defaultValue={plano.tipo_veiculo}>
                      {(Object.keys(NOMES_DE_TIPO) as TipoVeiculo[]).map((t) => (
                        <option key={t} value={t}>
                          {NOMES_DE_TIPO[t]}
                        </option>
                      ))}
                    </Selecao>
                  </Campo>
                  <Campo rotulo="Ordem">
                    <Entrada name="ordem" inputMode="numeric" defaultValue={plano.ordem} />
                  </Campo>
                </div>
                <fieldset>
                  <legend className="text-sm font-medium text-marinho-900">Regionais atendidas</legend>
                  <p className="text-xs text-slate-500">O plano só aparece na cotação das regionais marcadas.</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {todas.map((r) => {
                      const marcada = idsAtendidas.includes(r.id);
                      return (
                        <label
                          key={r.id}
                          className={cx(
                            "flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm",
                            marcada ? "border-marinho-300 bg-marinho-50" : "border-areia-200",
                          )}
                        >
                          <input type="checkbox" name="regionais" value={r.id} defaultChecked={marcada} className="accent-marinho-800" />
                          {r.nome}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
              <div className="mt-4">
                <BotaoEnviar>Salvar dados</BotaoEnviar>
              </div>
            </Formulario>
          </Cartao>

          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marinho-900">Apagar plano</h2>
            <p className="mt-1 text-sm text-slate-600">
              Tira o plano das cotações novas e apaga as mensalidades dele nas tabelas. As cotações já geradas não
              mudam.
            </p>
            <Formulario
              acao={apagarPlano.bind(null, plano.id)}
              confirmar={`Apagar o plano ${plano.nome} e as mensalidades dele em todas as tabelas?`}
              className="mt-3"
            >
              <BotaoEnviar variante="perigo" salvando="Apagando…">
                Apagar plano
              </BotaoEnviar>
            </Formulario>
          </Cartao>
        </div>

        <Cartao className="min-w-0 p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">O que o plano inclui</h2>
          <p className="text-sm text-slate-600">A composição é por regional. Escolha a regional para editar.</p>

          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Regional">
            {todas.map((r) => {
              const ativa = r.id === atual?.id;
              const atende = idsAtendidas.includes(r.id);
              return (
                <Link
                  key={r.id}
                  href={`/configuracao/planos/${plano.id}?regional=${r.id}`}
                  role="tab"
                  aria-selected={ativa}
                  scroll={false}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-sm font-medium",
                    ativa
                      ? "border-marinho-900 bg-marinho-900 text-white"
                      : "border-areia-300 bg-white text-marinho-800 hover:bg-areia-100",
                    !atende && !ativa && "opacity-60",
                  )}
                >
                  {r.nome}
                </Link>
              );
            })}
          </div>

          {atual && composicaoAtual ? (
            <div className="mt-5">
              {!idsAtendidas.includes(atual.id) ? (
                <Aviso tipo="atencao" className="mb-4">
                  O plano não atende {atual.nome}: marque a regional em &quot;Dados do plano&quot; para ele aparecer
                  nas cotações de lá.
                </Aviso>
              ) : null}
              <EditorDeComposicao
                key={`${plano.id}:${atual.id}`}
                planoId={plano.id}
                regionalId={atual.id}
                inicial={composicaoAtual}
                servicos={servicos ?? []}
                adicionais={adicionais ?? []}
                outras={todas
                  .filter((r) => r.id !== atual.id)
                  .map((r) => ({ id: r.id, nome: r.nome, composicao: composicaoDe(r.id) }))
                  .filter((o) => o.composicao.servicos.length + o.composicao.adicionais.length > 0)}
              />
            </div>
          ) : (
            <Aviso tipo="atencao" className="mt-4">
              Cadastre uma regional antes de montar a composição.
            </Aviso>
          )}
        </Cartao>
      </div>
    </div>
  );
}
