import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoDaPagina, Campo, Cartao, Entrada, Selecao, Selo, classesBotao } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { NOMES_DE_TIPO } from "@/lib/negociacoes/tipos";
import type { TipoVeiculo } from "@/lib/motor/tipos";
import { criarPlano } from "./acoes";

export const metadata: Metadata = { title: "Planos" };

export default async function Planos() {
  const { db } = await comoAdmin();
  const [{ data: planos }, { data: regionais }, { data: atendidas }, { data: servicos }] = await Promise.all([
    db.from("planos").select("id, nome, descricao, tipo_veiculo, ordem").order("ordem").order("nome"),
    db.from("regionais").select("id, nome").order("nome"),
    db.from("plano_regionais").select("plano_id, regional_id"),
    db.from("plano_servicos").select("plano_id, regional_id"),
  ]);
  const nomeDaRegional = new Map((regionais ?? []).map((r) => [r.id, r.nome]));

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Planos"
        descricao="Plano é um pacote de serviços. O que ele inclui e os adicionais que oferece mudam por regional."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {(planos ?? []).map((p) => {
          const regionaisDoPlano = (atendidas ?? []).filter((a) => a.plano_id === p.id).map((a) => a.regional_id);
          return (
            <Cartao key={p.id} className="flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-marinho-900">{p.nome}</h2>
                  <p className="text-sm text-slate-600">{p.descricao}</p>
                </div>
                <Selo tom="azul">{NOMES_DE_TIPO[p.tipo_veiculo as TipoVeiculo]}</Selo>
              </div>
              <p className="mt-3 text-xs text-slate-500">Ordem na cotação: {p.ordem}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {regionaisDoPlano.length === 0 ? (
                  <li className="text-sm text-ambar-700">Não atende nenhuma regional: não aparece em cotação.</li>
                ) : (
                  regionaisDoPlano.map((r) => (
                    <li key={r}>
                      <Selo>
                        {nomeDaRegional.get(r) ?? r} ·{" "}
                        {(servicos ?? []).filter((s) => s.plano_id === p.id && s.regional_id === r).length} serviços
                      </Selo>
                    </li>
                  ))
                )}
              </ul>
              <div className="mt-4 pt-1">
                <Link href={`/configuracao/planos/${p.id}`} className={classesBotao("secundario")}>
                  Editar plano e composição
                </Link>
              </div>
            </Cartao>
          );
        })}

        <Cartao className="p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Novo plano</h2>
          <Formulario acao={criarPlano} className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Nome" className="sm:col-span-2">
                <Entrada name="nome" placeholder="Ex.: Premium" required />
              </Campo>
              <Campo rotulo="Descrição" className="sm:col-span-2">
                <Entrada name="descricao" placeholder="Uma frase que aparece na proposta" />
              </Campo>
              <Campo rotulo="Tipo de veículo">
                <Selecao name="tipo_veiculo" defaultValue="carro">
                  {(Object.keys(NOMES_DE_TIPO) as TipoVeiculo[]).map((t) => (
                    <option key={t} value={t}>
                      {NOMES_DE_TIPO[t]}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Ordem" dica="Menor aparece antes.">
                <Entrada name="ordem" inputMode="numeric" defaultValue="40" />
              </Campo>
            </div>
            <div className="mt-4">
              <BotaoEnviar variante="secundario">Criar plano</BotaoEnviar>
            </div>
          </Formulario>
          <p className="mt-3 text-xs text-slate-500">
            Depois de criar: marque as regionais, monte a composição e informe a mensalidade nas faixas das
            tabelas de preços.
          </p>
        </Cartao>
      </div>
    </div>
  );
}
