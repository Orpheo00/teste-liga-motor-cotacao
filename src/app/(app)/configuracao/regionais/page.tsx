import type { Metadata } from "next";
import { CabecalhoDaPagina, Campo, Cartao, Entrada } from "@/components/ui/basicos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { comoAdmin } from "@/lib/configuracao";
import { cx } from "@/lib/formatos";
import { UFS } from "@/lib/ufs";
import { apagarRegional, criarRegional, salvarRegional } from "./acoes";

export const metadata: Metadata = { title: "Regionais" };

export default async function Regionais() {
  const { db } = await comoAdmin();
  const [{ data: regionais }, { data: ufs }] = await Promise.all([
    db.from("regionais").select("id, nome").order("nome"),
    db.from("regional_ufs").select("uf, regional_id"),
  ]);
  const donoDaUf = new Map((ufs ?? []).map((u) => [u.uf, u.regional_id]));
  const nomeDaRegional = new Map((regionais ?? []).map((r) => [r.id, r.nome]));
  const semRegional = UFS.filter((u) => !donoDaUf.has(u.sigla));

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Regionais"
        descricao="A regional sai do estado onde o veículo circula. Cada estado pertence a uma regional só."
      />

      {semRegional.length > 0 ? (
        <p className="mb-4 rounded-lg border border-ambar-200 bg-ambar-50 px-3 py-2 text-sm text-ambar-700">
          Estados sem regional (não dá para cotar neles): {semRegional.map((u) => u.sigla).join(", ")}.
        </p>
      ) : null}

      <div className="space-y-4">
        {(regionais ?? []).map((r) => (
          // A chave inclui os estados: se outra regional levar um estado daqui, o cartão é refeito.
          <Cartao
            key={`${r.id}:${(ufs ?? []).filter((u) => u.regional_id === r.id).map((u) => u.uf).sort().join("")}`}
            className="p-4 sm:p-5"
          >
            <Formulario acao={salvarRegional.bind(null, r.id)}>
              <div className="flex flex-wrap items-end gap-3">
                <Campo rotulo="Nome" className="w-full max-w-xs">
                  <Entrada name="nome" defaultValue={r.nome} required />
                </Campo>
                <p className="pb-2.5 text-xs text-slate-500">id: {r.id}</p>
              </div>
              <fieldset className="mt-4">
                <legend className="text-sm font-medium text-marinho-900">Estados</legend>
                <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6 lg:grid-cols-9">
                  {UFS.map((uf) => {
                    const dono = donoDaUf.get(uf.sigla);
                    const daqui = dono === r.id;
                    return (
                      <label
                        key={uf.sigla}
                        title={dono && !daqui ? `${uf.nome}: hoje em ${nomeDaRegional.get(dono)}` : uf.nome}
                        className={cx(
                          "flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-sm",
                          daqui ? "border-marinho-300 bg-marinho-50" : "border-areia-200",
                        )}
                      >
                        <input type="checkbox" name="ufs" value={uf.sigla} defaultChecked={daqui} className="accent-marinho-800" />
                        <span className="font-medium">{uf.sigla}</span>
                        {dono && !daqui ? <span className="truncate text-[10px] text-slate-400">{nomeDaRegional.get(dono)}</span> : null}
                      </label>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Marcar um estado que está em outra regional move o estado para esta.
                </p>
              </fieldset>
              <div className="mt-4">
                <BotaoEnviar>Salvar regional</BotaoEnviar>
              </div>
            </Formulario>
            <Formulario
              acao={apagarRegional.bind(null, r.id)}
              confirmar={`Apagar a regional ${r.nome}? Os estados dela ficam sem regional.`}
              className="mt-3 border-t border-areia-200 pt-3"
            >
              <BotaoEnviar variante="perigo" tamanho="sm" salvando="Apagando…">
                Apagar regional
              </BotaoEnviar>
            </Formulario>
          </Cartao>
        ))}

        <Cartao className="p-4 sm:p-5">
          <h2 className="text-base font-semibold text-marinho-900">Nova regional</h2>
          <Formulario acao={criarRegional} limparAoSalvar className="mt-3">
            <div className="flex flex-wrap items-end gap-3">
              <Campo rotulo="Nome" className="w-full max-w-xs">
                <Entrada name="nome" placeholder="Ex.: Litoral" required />
              </Campo>
              <BotaoEnviar variante="secundario">Criar regional</BotaoEnviar>
            </div>
          </Formulario>
        </Cartao>
      </div>
    </div>
  );
}
