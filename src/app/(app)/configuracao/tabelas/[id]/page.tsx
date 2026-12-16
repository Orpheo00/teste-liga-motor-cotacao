import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditorDeFaixas, type FaixaInicial } from "@/components/configuracao/editor-de-faixas";
import { Aviso, CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao, classesBotao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { cx } from "@/lib/formatos";
import { apagarTabela, salvarTabela } from "../acoes";

export const metadata: Metadata = { title: "Editar tabela de preços" };

interface FaixaLida extends Omit<FaixaInicial, "mensalidades"> {
  categoria_id: string;
  faixa_mensalidades: { plano_id: string; centavos: number }[];
}

export default async function EditarTabela({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoria?: string }>;
}) {
  const { id: idBruto } = await params;
  const id = decodeURIComponent(idBruto);
  const { categoria: categoriaPedida } = await searchParams;
  const { db } = await comoAdmin();

  const [{ data: tabela }, { data: categorias }, { data: listas }, { data: faixasLidas }, { data: planos }, { data: atendem }] =
    await Promise.all([
      db
        .from("tabelas")
        .select("id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, regionais(nome)")
        .eq("id", id)
        .maybeSingle(),
      db.from("categorias").select("id, nome, tipo_veiculo, desempate").order("tipo_veiculo").order("nome"),
      db.from("listas_veiculos").select("id, nome").order("id"),
      db
        .from("faixas")
        .select(
          "categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, faixa_mensalidades(plano_id, centavos)",
        )
        .eq("tabela_id", id)
        .order("fipe_de_centavos")
        .limit(1000),
      db.from("planos").select("id, nome, tipo_veiculo, ordem").order("ordem").order("nome"),
      db.from("plano_regionais").select("plano_id, regional_id"),
    ]);
  if (!tabela) notFound();

  const faixas = (faixasLidas ?? []) as unknown as FaixaLida[];
  const todasCategorias = categorias ?? [];
  const quantas = (categoria: string) => faixas.filter((f) => f.categoria_id === categoria).length;
  const atual =
    todasCategorias.find((c) => c.id === categoriaPedida) ??
    todasCategorias.find((c) => quantas(c.id) > 0) ??
    todasCategorias[0];

  const daCategoria = atual ? faixas.filter((f) => f.categoria_id === atual.id) : [];
  const inicial: FaixaInicial[] = daCategoria.map((f) => ({
    fipe_de_centavos: f.fipe_de_centavos,
    fipe_ate_centavos: f.fipe_ate_centavos,
    adesao_centavos: f.adesao_centavos,
    participacao_tipo: f.participacao_tipo,
    participacao_centavos: f.participacao_centavos,
    participacao_bps: f.participacao_bps,
    cobra_rastreador: f.cobra_rastreador,
    mensalidades: Object.fromEntries(f.faixa_mensalidades.map((m) => [m.plano_id, m.centavos])),
  }));

  // Colunas de mensalidade: os planos do tipo da categoria que atendem a regional,
  // mais qualquer plano que já tenha valor nas faixas (para não sumir da tela).
  const comValor = new Set(daCategoria.flatMap((f) => f.faixa_mensalidades.map((m) => m.plano_id)));
  const atendemARegional = new Set(
    (atendem ?? []).filter((a) => a.regional_id === tabela.regional_id).map((a) => a.plano_id),
  );
  const planosDaGrade = (planos ?? []).filter(
    (p) => comValor.has(p.id) || (atual && p.tipo_veiculo === atual.tipo_veiculo && atendemARegional.has(p.id)),
  );
  const nomeDaRegional = (tabela.regionais as unknown as { nome: string } | null)?.nome ?? tabela.regional_id;
  const caminho = `/configuracao/tabelas/${encodeURIComponent(tabela.id)}`;

  return (
    <div>
      <CabecalhoDaPagina titulo={tabela.nome} descricao={`Tabela de preços · ${nomeDaRegional} · id: ${tabela.id}`}>
        <Link href="/configuracao/tabelas" className={classesBotao("secundario")}>
          Voltar para as tabelas
        </Link>
      </CabecalhoDaPagina>

      <div className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <Cartao className="p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marca-900">Vigência e dados da tabela</h2>
            <Formulario acao={salvarTabela.bind(null, tabela.id)} className="mt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome" className="sm:col-span-2">
                  <Entrada name="nome" defaultValue={tabela.nome} required />
                </Campo>
                <Campo rotulo="Vale a partir de">
                  <Entrada name="vigente_de" type="date" defaultValue={tabela.vigente_de} required />
                </Campo>
                <Campo rotulo="Vale até" dica="Em branco = sem data para acabar.">
                  <Entrada name="vigente_ate" type="date" defaultValue={tabela.vigente_ate ?? ""} />
                </Campo>
                <Campo rotulo="Adesão padrão" dica="Usada nas faixas sem adesão própria.">
                  <CampoDinheiro name="adesao_padrao_centavos" valorInicial={tabela.adesao_padrao_centavos} obrigatorio />
                </Campo>
                <Campo rotulo="Lista de veículos" dica="Diz a categoria de cada modelo.">
                  <Selecao name="lista_id" defaultValue={tabela.lista_id}>
                    {(listas ?? []).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nome ?? l.id}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
              </div>
              <div className="mt-4">
                <BotaoEnviar>Salvar dados</BotaoEnviar>
              </div>
            </Formulario>
          </Cartao>

          <Cartao className="h-fit p-4 sm:p-5">
            <h2 className="text-base font-semibold text-marca-900">Apagar tabela</h2>
            <p className="mt-1 text-sm text-slate-600">
              Apaga a tabela e todas as faixas dela. As cotações já geradas não mudam. Para só tirar de uso,
              preencha o &quot;vale até&quot;.
            </p>
            <Formulario
              acao={apagarTabela.bind(null, tabela.id)}
              confirmar={`Apagar a tabela ${tabela.nome} e as ${faixas.length} faixas dela?`}
              className="mt-3"
            >
              <BotaoEnviar variante="perigo" salvando="Apagando…">
                Apagar tabela
              </BotaoEnviar>
            </Formulario>
          </Cartao>
        </div>

        <Cartao className="min-w-0 p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marca-900">Faixas e valores</h2>
          <p className="text-sm text-slate-600">As faixas são por categoria de veículo. Escolha a categoria para editar.</p>

          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Categoria">
            {todasCategorias.map((c) => {
              const ativa = c.id === atual?.id;
              const total = quantas(c.id);
              return (
                <Link
                  key={c.id}
                  href={`${caminho}?categoria=${c.id}`}
                  role="tab"
                  aria-selected={ativa}
                  scroll={false}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-sm font-medium",
                    ativa
                      ? "border-marca-900 bg-marca-900 text-sobre-marca"
                      : "border-neutro-300 bg-superficie text-marca-800 hover:bg-neutro-100",
                    total === 0 && !ativa && "opacity-60",
                  )}
                >
                  {c.nome} ({total})
                </Link>
              );
            })}
          </div>

          {atual ? (
            <div className="mt-5">
              {planosDaGrade.length === 0 ? (
                <Aviso tipo="atencao" className="mb-4">
                  Nenhum plano deste tipo de veículo atende {nomeDaRegional}: marque a regional no plano para a
                  coluna de mensalidade aparecer aqui.
                </Aviso>
              ) : null}
              <EditorDeFaixas
                key={`${tabela.id}:${atual.id}`}
                tabelaId={tabela.id}
                categoriaId={atual.id}
                adesaoPadraoCentavos={tabela.adesao_padrao_centavos}
                planos={planosDaGrade.map((p) => ({ id: p.id, nome: p.nome }))}
                inicial={inicial}
              />
            </div>
          ) : (
            <Aviso tipo="atencao" className="mt-4">
              Não há categorias de veículo cadastradas.
            </Aviso>
          )}
        </Cartao>
      </div>
    </div>
  );
}
