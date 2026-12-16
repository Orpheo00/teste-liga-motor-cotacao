import type { Metadata } from "next";
import { CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { cx } from "@/lib/formatos";
import { apagarBase, criarBase, salvarBase } from "./acoes";

export const metadata: Metadata = { title: "Bases" };

export default async function Bases() {
  const { db } = await comoAdmin();
  const [{ data: bases }, { data: regionais }, { data: ligacoes }] = await Promise.all([
    db.from("bases").select("id, nome, publico").order("nome"),
    db.from("regionais").select("id, nome").order("nome"),
    db.from("base_regionais").select("base_id, regional_id"),
  ]);
  const atende = (base: string, regional: string) =>
    (ligacoes ?? []).some((l) => l.base_id === base && l.regional_id === regional);

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Bases"
        descricao="Base é a equipe de vendas. Ela só cota nas regionais que atende; com uma regional só, o estado deixa de ser obrigatório."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {(bases ?? []).map((b) => (
          <Cartao key={b.id} className="p-4 sm:p-5">
            <Formulario acao={salvarBase.bind(null, b.id)}>
              <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                <Campo rotulo="Nome" dica={`id: ${b.id}`}>
                  <Entrada name="nome" defaultValue={b.nome} required />
                </Campo>
                <Campo rotulo="Público">
                  <Selecao name="publico" defaultValue={b.publico}>
                    <option value="interno">Interno</option>
                    <option value="externo">Externo</option>
                  </Selecao>
                </Campo>
              </div>
              <fieldset className="mt-3">
                <legend className="text-sm font-medium text-marinho-900">Regionais atendidas</legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(regionais ?? []).map((r) => {
                    const marcada = atende(b.id, r.id);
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
              <div className="mt-4">
                <BotaoEnviar>Salvar base</BotaoEnviar>
              </div>
            </Formulario>
            <Formulario
              acao={apagarBase.bind(null, b.id)}
              confirmar={`Apagar a base ${b.nome}?`}
              className="mt-3 border-t border-areia-200 pt-3"
            >
              <BotaoEnviar variante="perigo" tamanho="sm" salvando="Apagando…">
                Apagar base
              </BotaoEnviar>
            </Formulario>
          </Cartao>
        ))}

        <Cartao className="p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Nova base</h2>
          <Formulario acao={criarBase} limparAoSalvar className="mt-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <Campo rotulo="Nome">
                <Entrada name="nome" placeholder="Ex.: Parceiros C" required />
              </Campo>
              <Campo rotulo="Público">
                <Selecao name="publico" defaultValue="interno">
                  <option value="interno">Interno</option>
                  <option value="externo">Externo</option>
                </Selecao>
              </Campo>
            </div>
            <div className="mt-4">
              <BotaoEnviar variante="secundario">Criar base</BotaoEnviar>
            </div>
          </Formulario>
        </Cartao>
      </div>
    </div>
  );
}
