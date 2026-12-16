import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao, Selo, Vazio, classesBotao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { dataBr, reais } from "@/lib/formatos";
import { hojeEmSaoPaulo } from "@/lib/motor/datas";
import { criarTabela } from "./acoes";

export const metadata: Metadata = { title: "Tabelas de preços" };

export default async function Tabelas() {
  const { db } = await comoAdmin();
  const [{ data: tabelas }, { data: regionais }, { data: listas }] = await Promise.all([
    db
      .from("tabelas")
      .select("id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, faixas(count)")
      .order("vigente_de", { ascending: false }),
    db.from("regionais").select("id, nome").order("nome"),
    db.from("listas_veiculos").select("id, nome").order("id"),
  ]);
  const hoje = hojeEmSaoPaulo();
  const todas = tabelas ?? [];

  // Em cada regional vale a tabela vigente de início mais recente.
  const emUso = new Map<string, string>();
  for (const t of todas) {
    const vigente = t.vigente_de <= hoje && (!t.vigente_ate || hoje <= t.vigente_ate);
    if (vigente && !emUso.has(t.regional_id)) emUso.set(t.regional_id, t.id);
  }

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Tabelas de preços"
        descricao="Cada regional tem as suas tabelas. A cotação usa a que está vigente na data; se houver mais de uma, a de início mais recente."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {(regionais ?? []).length === 0 ? (
            <Vazio titulo="Cadastre uma regional antes de criar tabelas." />
          ) : null}
          {(regionais ?? []).map((regional) => {
            const daRegional = todas.filter((t) => t.regional_id === regional.id);
            return (
              <section key={regional.id}>
                <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-600 uppercase">{regional.nome}</h2>
                {daRegional.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-areia-300 bg-white/60 px-3 py-4 text-sm text-ambar-700">
                    Sem tabela: não dá para cotar nesta regional.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {daRegional.map((t) => {
                      const contagem = (t.faixas as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
                      const situacao =
                        emUso.get(regional.id) === t.id
                          ? { tom: "verde" as const, texto: "Em uso hoje" }
                          : t.vigente_de > hoje
                            ? { tom: "azul" as const, texto: "Começa depois" }
                            : t.vigente_ate && t.vigente_ate < hoje
                              ? { tom: "neutro" as const, texto: "Encerrada" }
                              : { tom: "ambar" as const, texto: "Vigente, mas há outra mais recente" };
                      return (
                        <Cartao key={t.id} className="flex flex-wrap items-center gap-3 p-4">
                          <div className="min-w-0 flex-1 basis-64">
                            <p className="font-semibold text-marinho-900">{t.nome}</p>
                            <p className="text-sm text-slate-600">
                              De {dataBr(t.vigente_de)} {t.vigente_ate ? `até ${dataBr(t.vigente_ate)}` : "em diante"} ·
                              adesão {reais(t.adesao_padrao_centavos)} · {contagem} faixas
                            </p>
                          </div>
                          <Selo tom={situacao.tom}>{situacao.texto}</Selo>
                          <Link href={`/configuracao/tabelas/${t.id}`} className={classesBotao("secundario", "sm")}>
                            Editar
                          </Link>
                        </Cartao>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <Cartao className="h-fit p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Nova tabela</h2>
          <p className="mt-1 text-xs text-slate-500">
            Para reajustar preços: crie uma tabela nova copiando a atual, mude os valores e deixe a antiga encerrar
            na véspera. As cotações já feitas continuam como foram geradas.
          </p>
          <Formulario acao={criarTabela} className="mt-3">
            <div className="space-y-3">
              <Campo rotulo="Regional">
                <Selecao name="regional_id" required defaultValue="">
                  <option value="" disabled>
                    Escolha
                  </option>
                  {(regionais ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Nome">
                <Entrada name="nome" placeholder="Ex.: Sudeste — janeiro/2027" required />
              </Campo>
              <Campo rotulo="Começa a valer em">
                <Entrada name="vigente_de" type="date" required />
              </Campo>
              <Campo rotulo="Copiar faixas e valores de" dica="Copia também a adesão padrão e a lista, se ficarem em branco.">
                <Selecao name="copiar_de" defaultValue="">
                  <option value="">Não copiar (começar vazia)</option>
                  {todas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({dataBr(t.vigente_de)})
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Adesão padrão">
                <CampoDinheiro name="adesao_padrao_centavos" placeholder="igual à copiada" />
              </Campo>
              <Campo rotulo="Lista de veículos" dica="Diz a categoria de cada modelo. As listas vêm da importação.">
                <Selecao name="lista_id" defaultValue="">
                  <option value="">Igual à copiada</option>
                  {(listas ?? []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nome ?? l.id}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <label className="flex items-start gap-2 text-sm text-marinho-900">
                <input type="checkbox" name="encerrar_anteriores" defaultChecked className="mt-0.5 accent-marinho-800" />
                Encerrar na véspera as tabelas abertas desta regional
              </label>
            </div>
            <div className="mt-4">
              <BotaoEnviar variante="secundario" salvando="Criando…">
                Criar tabela
              </BotaoEnviar>
            </div>
          </Formulario>
        </Cartao>
      </div>
    </div>
  );
}
