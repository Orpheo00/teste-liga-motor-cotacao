"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { salvarComposicao } from "@/app/(app)/configuracao/planos/acoes";
import { Aviso, Botao, Entrada, Selecao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";

export interface ComposicaoDoPlano {
  servicos: { servico: string; detalhe: string | null }[];
  adicionais: { adicional: string; preco_centavos: number }[];
}

/**
 * O que o plano inclui numa regional: serviços (a ordem é a da proposta, cada um
 * pode ter um detalhe) e os adicionais oferecidos, com o preço dali.
 */
export function EditorDeComposicao({
  planoId,
  regionalId,
  inicial,
  servicos,
  adicionais,
  outras,
}: {
  planoId: string;
  regionalId: string;
  inicial: ComposicaoDoPlano;
  servicos: { id: string; nome: string }[];
  adicionais: { id: string; nome: string; preco_centavos: number }[];
  /** Composições das outras regionais, para copiar. */
  outras: { id: string; nome: string; composicao: ComposicaoDoPlano }[];
}) {
  const [itens, setItens] = useState(inicial.servicos);
  const [extras, setExtras] = useState(inicial.adicionais);
  const [novoServico, setNovoServico] = useState("");
  const [novoAdicional, setNovoAdicional] = useState("");
  const [copiarDe, setCopiarDe] = useState("");
  const [alterado, setAlterado] = useState(false);
  const [retorno, setRetorno] = useState<{ erro?: string; ok?: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const nomeDoServico = (id: string) => servicos.find((s) => s.id === id)?.nome ?? id;
  const nomeDoAdicional = (id: string) => adicionais.find((a) => a.id === id)?.nome ?? id;
  const servicosLivres = servicos.filter((s) => !itens.some((i) => i.servico === s.id));
  const adicionaisLivres = adicionais.filter((a) => !extras.some((e) => e.adicional === a.id));

  const mudou = () => {
    setAlterado(true);
    setRetorno(null);
  };

  function mover(indice: number, passo: -1 | 1) {
    const destino = indice + passo;
    if (destino < 0 || destino >= itens.length) return;
    const copia = [...itens];
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
    setItens(copia);
    mudou();
  }

  function salvar() {
    iniciar(async () => {
      const r = await salvarComposicao(planoId, regionalId, { servicos: itens, adicionais: extras });
      setRetorno(r);
      if (r.ok) setAlterado(false);
    });
  }

  return (
    <div className="space-y-6">
      {outras.length > 0 ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-pessego-200 bg-pessego-50 p-3">
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-xs font-medium text-slate-600">Copiar a composição de outra regional</span>
            <Selecao value={copiarDe} onChange={(e) => setCopiarDe(e.target.value)}>
              <option value="">Escolha a regional</option>
              {outras.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome} ({o.composicao.servicos.length} serviços, {o.composicao.adicionais.length} adicionais)
                </option>
              ))}
            </Selecao>
          </label>
          <Botao
            variante="secundario"
            disabled={!copiarDe}
            onClick={() => {
              const origem = outras.find((o) => o.id === copiarDe);
              if (!origem) return;
              setItens(origem.composicao.servicos);
              setExtras(origem.composicao.adicionais);
              mudou();
            }}
          >
            Copiar para cá
          </Botao>
        </div>
      ) : null}

      <section>
        <h3 className="text-sm font-semibold text-cola-900">Serviços ({itens.length})</h3>
        <p className="text-xs text-slate-500">A ordem daqui é a ordem em que aparecem na cotação e na proposta.</p>
        {itens.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-pessego-300 px-3 py-4 text-center text-sm text-slate-500">
            Nenhum serviço nesta regional.
          </p>
        ) : (
          <ol className="mt-3 space-y-1.5">
            {itens.map((item, i) => (
              <li key={item.servico} className="flex flex-wrap items-center gap-2 rounded-lg border border-pessego-200 bg-superficie p-2">
                <span className="w-6 text-center text-xs text-slate-400 tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 basis-56 text-sm text-cola-900">{nomeDoServico(item.servico)}</span>
                <Entrada
                  value={item.detalhe ?? ""}
                  onChange={(e) => {
                    setItens(itens.map((x, j) => (j === i ? { ...x, detalhe: e.target.value } : x)));
                    mudou();
                  }}
                  placeholder="Detalhe (opcional): ex. 500km de ida e 500km de volta"
                  aria-label={`Detalhe de ${nomeDoServico(item.servico)}`}
                  className="h-9 min-w-0 flex-1 basis-56"
                />
                <span className="flex gap-1">
                  <Botao variante="fantasma" tamanho="sm" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
                    <ArrowUp className="h-4 w-4" />
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    onClick={() => mover(i, 1)}
                    disabled={i === itens.length - 1}
                    aria-label="Descer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    onClick={() => {
                      setItens(itens.filter((_, j) => j !== i));
                      mudou();
                    }}
                    aria-label={`Tirar ${nomeDoServico(item.servico)}`}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Botao>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Selecao
            value={novoServico}
            onChange={(e) => setNovoServico(e.target.value)}
            className="min-w-0 flex-1 basis-64"
            aria-label="Serviço para incluir"
          >
            <option value="">{servicosLivres.length ? "Incluir um serviço…" : "Todos os serviços já estão no plano"}</option>
            {servicosLivres.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Selecao>
          <Botao
            variante="secundario"
            disabled={!novoServico}
            onClick={() => {
              setItens([...itens, { servico: novoServico, detalhe: null }]);
              setNovoServico("");
              mudou();
            }}
          >
            <Plus className="h-4 w-4" /> Incluir
          </Botao>
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-cola-900">Adicionais oferecidos ({extras.length})</h3>
        <p className="text-xs text-slate-500">
          O vendedor só pode marcar os adicionais desta lista, pelo preço daqui.
        </p>
        {extras.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-pessego-300 px-3 py-4 text-center text-sm text-slate-500">
            Nenhum adicional oferecido nesta regional.
          </p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {extras.map((extra, i) => (
              <li key={extra.adicional} className="flex flex-wrap items-center gap-2 rounded-lg border border-pessego-200 bg-superficie p-2">
                <span className="min-w-0 flex-1 basis-48 text-sm text-cola-900">{nomeDoAdicional(extra.adicional)}</span>
                <CampoDinheiro
                  className="w-36"
                  valor={extra.preco_centavos}
                  aoMudar={(centavos) => {
                    setExtras(extras.map((x, j) => (j === i ? { ...x, preco_centavos: centavos ?? 0 } : x)));
                    mudou();
                  }}
                />
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  onClick={() => {
                    setExtras(extras.filter((_, j) => j !== i));
                    mudou();
                  }}
                  aria-label={`Tirar ${nomeDoAdicional(extra.adicional)}`}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Botao>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Selecao
            value={novoAdicional}
            onChange={(e) => setNovoAdicional(e.target.value)}
            className="min-w-0 flex-1 basis-64"
            aria-label="Adicional para oferecer"
          >
            <option value="">{adicionaisLivres.length ? "Oferecer um adicional…" : "Todos os adicionais já são oferecidos"}</option>
            {adicionaisLivres.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </Selecao>
          <Botao
            variante="secundario"
            disabled={!novoAdicional}
            onClick={() => {
              const cadastro = adicionais.find((a) => a.id === novoAdicional);
              setExtras([...extras, { adicional: novoAdicional, preco_centavos: cadastro?.preco_centavos ?? 0 }]);
              setNovoAdicional("");
              mudou();
            }}
          >
            <Plus className="h-4 w-4" /> Oferecer
          </Botao>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-pessego-200 pt-4">
        <Botao onClick={salvar} disabled={salvando || !alterado}>
          {salvando ? "Salvando…" : "Salvar composição"}
        </Botao>
        {alterado && !salvando ? <span className="text-sm text-amber-700">Há alterações não salvas.</span> : null}
      </div>
      {retorno?.erro ? <Aviso tipo="erro">{retorno.erro}</Aviso> : null}
      {retorno?.ok ? <Aviso tipo="ok">{retorno.ok}</Aviso> : null}
    </div>
  );
}
