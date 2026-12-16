import type { Metadata } from "next";
import { CabecalhoDaPagina, Campo, Cartao, Entrada } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { cx, reais } from "@/lib/formatos";
import { apagarAdicional, criarAdicional, salvarAdicional } from "./acoes";

export const metadata: Metadata = { title: "Adicionais" };

export default async function Adicionais() {
  const { db } = await comoAdmin();
  const [{ data: adicionais }, { data: conflitos }, { data: usos }] = await Promise.all([
    db.from("adicionais").select("id, nome, preco_centavos").order("nome"),
    db.from("adicional_conflitos").select("adicional_id, conflita_com_id"),
    db.from("plano_adicionais").select("adicional_id, plano_id, regional_id, preco_centavos"),
  ]);
  const conflita = (a: string, b: string) =>
    (conflitos ?? []).some(
      (c) => (c.adicional_id === a && c.conflita_com_id === b) || (c.adicional_id === b && c.conflita_com_id === a),
    );

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Adicionais"
        descricao="Serviços extras, com preço próprio, que somam na mensalidade. Cada plano escolhe quais oferece em cada regional."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {(adicionais ?? []).map((a) => {
          const usosDele = (usos ?? []).filter((u) => u.adicional_id === a.id);
          const precosDiferentes = [...new Set(usosDele.map((u) => u.preco_centavos))].filter(
            (p) => p !== a.preco_centavos,
          );
          const conflitosDele = (adicionais ?? []).filter((o) => o.id !== a.id && conflita(a.id, o.id)).map((o) => o.id);
          return (
            <Cartao key={`${a.id}:${conflitosDele.join(",")}`} className="p-4 sm:p-5">
              <Formulario acao={salvarAdicional.bind(null, a.id)}>
                <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                  <Campo rotulo="Nome" dica={`id: ${a.id}`}>
                    <Entrada name="nome" defaultValue={a.nome} required />
                  </Campo>
                  <Campo rotulo="Preço por mês">
                    <CampoDinheiro name="preco_centavos" valorInicial={a.preco_centavos} />
                  </Campo>
                </div>

                <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="aplicar_nos_planos" defaultChecked className="mt-0.5 accent-marinho-800" />
                  <span>
                    Aplicar este preço nos planos que oferecem o adicional
                    <span className="block text-xs text-slate-500">
                      Hoje em {usosDele.length} composições de plano
                      {precosDiferentes.length
                        ? `, algumas com outro preço (${precosDiferentes.map(reais).join(", ")})`
                        : ""}
                      . Na cotação vale o preço do plano.
                    </span>
                  </span>
                </label>

                <fieldset className="mt-4">
                  <legend className="text-sm font-medium text-marinho-900">Não pode ir junto com</legend>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(adicionais ?? [])
                      .filter((o) => o.id !== a.id)
                      .map((o) => {
                        const marcado = conflitosDele.includes(o.id);
                        return (
                          <label
                            key={o.id}
                            className={cx(
                              "flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm",
                              marcado ? "border-red-200 bg-red-50" : "border-areia-200",
                            )}
                          >
                            <input type="checkbox" name="conflitos" value={o.id} defaultChecked={marcado} className="accent-marinho-800" />
                            {o.nome}
                          </label>
                        );
                      })}
                  </div>
                </fieldset>

                <div className="mt-4">
                  <BotaoEnviar>Salvar adicional</BotaoEnviar>
                </div>
              </Formulario>
              <Formulario
                acao={apagarAdicional.bind(null, a.id)}
                confirmar={`Apagar "${a.nome}"? Ele sai de todos os planos.`}
                className="mt-3 border-t border-areia-200 pt-3"
              >
                <BotaoEnviar variante="perigo" tamanho="sm" salvando="Apagando…">
                  Apagar adicional
                </BotaoEnviar>
              </Formulario>
            </Cartao>
          );
        })}

        <Cartao className="p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Novo adicional</h2>
          <Formulario acao={criarAdicional} limparAoSalvar className="mt-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <Campo rotulo="Nome">
                <Entrada name="nome" placeholder="Ex.: Vidros: 100%" required />
              </Campo>
              <Campo rotulo="Preço por mês">
                <CampoDinheiro name="preco_centavos" />
              </Campo>
            </div>
            <div className="mt-4">
              <BotaoEnviar variante="secundario">Criar adicional</BotaoEnviar>
            </div>
          </Formulario>
        </Cartao>
      </div>
    </div>
  );
}
