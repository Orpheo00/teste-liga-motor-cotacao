import type { Metadata } from "next";
import { CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { apagarServico, criarServico, salvarServico } from "./acoes";

export const metadata: Metadata = { title: "Serviços" };

export default async function Servicos() {
  const { db } = await comoAdmin();
  const [{ data: servicos }, { data: usos }] = await Promise.all([
    db.from("servicos").select("id, nome, tipo, descricao").order("tipo").order("nome"),
    db.from("plano_servicos").select("servico_id, plano_id"),
  ]);
  const planosQueUsam = (id: string) => new Set((usos ?? []).filter((u) => u.servico_id === id).map((u) => u.plano_id)).size;

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Serviços"
        descricao="O que os planos oferecem. O nome é o texto que aparece na cotação e na proposta."
      />

      <Cartao className="mb-6 p-4 sm:p-5">
        <h2 className="text-base font-semibold text-marinho-900">Novo serviço</h2>
        <Formulario acao={criarServico} limparAoSalvar className="mt-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <Campo rotulo="Nome">
              <Entrada name="nome" placeholder="Ex.: Carro reserva: 10 dias" required />
            </Campo>
            <Campo rotulo="Tipo">
              <Selecao name="tipo" defaultValue="beneficio">
                <option value="beneficio">Benefício</option>
                <option value="assistencia">Assistência</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Descrição" dica="Opcional" className="sm:col-span-2">
              <Entrada name="descricao" />
            </Campo>
          </div>
          <div className="mt-4">
            <BotaoEnviar variante="secundario">Criar serviço</BotaoEnviar>
          </div>
        </Formulario>
      </Cartao>

      <h2 className="mb-3 text-base font-semibold text-marinho-900">Cadastrados ({servicos?.length ?? 0})</h2>
      <ul className="space-y-2">
        {(servicos ?? []).map((s) => {
          const usadoEm = planosQueUsam(s.id);
          return (
            <li key={s.id}>
              <Cartao className="p-3 sm:p-4">
                <Formulario acao={salvarServico.bind(null, s.id)}>
                  <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
                    <Campo rotulo="Nome">
                      <Entrada name="nome" defaultValue={s.nome} required />
                    </Campo>
                    <Campo rotulo="Tipo">
                      <Selecao name="tipo" defaultValue={s.tipo}>
                        <option value="beneficio">Benefício</option>
                        <option value="assistencia">Assistência</option>
                      </Selecao>
                    </Campo>
                    <BotaoEnviar variante="secundario">Salvar</BotaoEnviar>
                    <Campo rotulo="Descrição" className="sm:col-span-3">
                      <Entrada name="descricao" defaultValue={s.descricao ?? ""} placeholder="Opcional" />
                    </Campo>
                  </div>
                </Formulario>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {usadoEm > 0 ? `Usado em ${usadoEm} ${usadoEm === 1 ? "plano" : "planos"}` : "Não está em nenhum plano"}
                  </span>
                  <Formulario
                    acao={apagarServico.bind(null, s.id)}
                    confirmar={
                      usadoEm > 0
                        ? `"${s.nome}" está em ${usadoEm} plano(s). Apagar tira o serviço deles também. Continuar?`
                        : `Apagar "${s.nome}"?`
                    }
                  >
                    <BotaoEnviar variante="perigo" tamanho="sm" salvando="Apagando…">
                      Apagar
                    </BotaoEnviar>
                  </Formulario>
                </div>
              </Cartao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
