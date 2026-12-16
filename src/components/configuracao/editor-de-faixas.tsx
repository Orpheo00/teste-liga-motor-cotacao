"use client";

import { useRef, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { salvarFaixas } from "@/app/(app)/configuracao/tabelas/acoes";
import { Aviso, Botao, Entrada, Selecao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { percentualDeBps, reais } from "@/lib/formatos";

export interface FaixaInicial {
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao_tipo: "fixa" | "percentual";
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number>;
}

interface Linha {
  chave: number;
  de: number | null;
  ate: number | null;
  adesao: number | null;
  tipo: "fixa" | "percentual";
  participacao: number | null;
  /** Percentual como a pessoa digita: "7" ou "7,5". */
  percentual: string;
  rastreador: boolean;
  mensalidades: Record<string, number | null>;
}

/** "7" -> 700, "7,5" -> 750. Vazio ou inválido -> null. */
function bpsDeTexto(texto: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(texto.trim());
  if (!m) return null;
  const bps = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return bps <= 10_000 ? bps : null;
}

/**
 * As faixas de valor FIPE de uma categoria numa tabela: de/até, adesão própria,
 * participação, rastreador e a mensalidade de cada plano.
 */
export function EditorDeFaixas({
  tabelaId,
  categoriaId,
  adesaoPadraoCentavos,
  planos,
  inicial,
}: {
  tabelaId: string;
  categoriaId: string;
  adesaoPadraoCentavos: number;
  planos: { id: string; nome: string }[];
  inicial: FaixaInicial[];
}) {
  const proxima = useRef(inicial.length);
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    inicial.map((f, i) => ({
      chave: i,
      de: f.fipe_de_centavos,
      ate: f.fipe_ate_centavos,
      adesao: f.adesao_centavos,
      tipo: f.participacao_tipo,
      participacao: f.participacao_centavos,
      percentual: f.participacao_bps == null ? "" : percentualDeBps(f.participacao_bps).replace("%", ""),
      rastreador: f.cobra_rastreador,
      mensalidades: { ...f.mensalidades },
    })),
  );
  const [alterado, setAlterado] = useState(false);
  const [retorno, setRetorno] = useState<{ erro?: string; ok?: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  function mudar(chave: number, parte: Partial<Linha>) {
    setLinhas((atuais) => atuais.map((l) => (l.chave === chave ? { ...l, ...parte } : l)));
    setAlterado(true);
    setRetorno(null);
  }

  function incluir() {
    const maiorAte = Math.max(-1, ...linhas.map((l) => l.ate ?? -1));
    const modelo = linhas.at(-1);
    setLinhas([
      ...linhas,
      {
        chave: proxima.current++,
        de: maiorAte + 1,
        ate: null,
        adesao: null,
        tipo: modelo?.tipo ?? "fixa",
        participacao: null,
        percentual: "",
        rastreador: false,
        mensalidades: {},
      },
    ]);
    setAlterado(true);
    setRetorno(null);
  }

  function tirar(chave: number) {
    setLinhas(linhas.filter((l) => l.chave !== chave));
    setAlterado(true);
    setRetorno(null);
  }

  // O que a pessoa precisa saber antes de salvar: buracos, sobreposição, teto.
  const completas = linhas
    .filter((l): l is Linha & { de: number; ate: number } => l.de != null && l.ate != null)
    .sort((a, b) => a.de - b.de);
  const alertas: string[] = [];
  if (completas.length && completas[0].de > 0) {
    alertas.push(`Veículos abaixo de ${reais(completas[0].de)} ficam sem faixa.`);
  }
  for (let i = 1; i < completas.length; i++) {
    const anterior = completas[i - 1];
    const esta = completas[i];
    if (esta.de <= anterior.ate) {
      alertas.push(`A faixa que começa em ${reais(esta.de)} entra na que termina em ${reais(anterior.ate)}.`);
    } else if (esta.de > anterior.ate + 1) {
      alertas.push(`Entre ${reais(anterior.ate)} e ${reais(esta.de)} não há faixa: esses valores ficam sem preço.`);
    }
  }
  const teto = completas.length ? Math.max(...completas.map((l) => l.ate)) : null;

  function salvar() {
    const envio: FaixaInicial[] = [];
    for (const [i, l] of linhas.entries()) {
      const numero = i + 1;
      if (l.de == null || l.ate == null) {
        setRetorno({ erro: `Linha ${numero}: preencha o valor "de" e o "até".` });
        return;
      }
      const bps = bpsDeTexto(l.percentual);
      if (l.tipo === "fixa" && l.participacao == null) {
        setRetorno({ erro: `Linha ${numero}: informe o valor da participação.` });
        return;
      }
      if (l.tipo === "percentual" && bps == null) {
        setRetorno({ erro: `Linha ${numero}: informe o percentual da participação (ex.: 7 ou 7,5).` });
        return;
      }
      const mensalidades: Record<string, number> = {};
      for (const [plano, valor] of Object.entries(l.mensalidades)) {
        if (valor != null) mensalidades[plano] = valor;
      }
      envio.push({
        fipe_de_centavos: l.de,
        fipe_ate_centavos: l.ate,
        adesao_centavos: l.adesao,
        participacao_tipo: l.tipo,
        participacao_centavos: l.tipo === "fixa" ? l.participacao : null,
        participacao_bps: l.tipo === "percentual" ? bps : null,
        cobra_rastreador: l.rastreador,
        mensalidades,
      });
    }
    iniciar(async () => {
      const r = await salvarFaixas(tabelaId, categoriaId, envio);
      setRetorno(r);
      if (r.ok) setAlterado(false);
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        As duas pontas pertencem à faixa: a próxima começa um centavo depois. Adesão em branco usa a padrão da
        tabela ({reais(adesaoPadraoCentavos)}). Mensalidade em branco = o plano não é vendido nessa faixa.
        {teto != null ? ` Teto da categoria: ${reais(teto)} (o maior "até").` : ""}
      </p>

      {linhas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-pessego-300 px-3 py-6 text-center text-sm text-slate-500">
          Nenhuma faixa nesta categoria: veículos dela saem como &quot;sem faixa de preço&quot; nesta tabela.
        </p>
      ) : (
        <div className="relative overflow-x-auto rounded-lg border border-pessego-200">
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr className="bg-pessego-50 text-left text-xs font-medium text-slate-600">
                <th className="px-1.5 py-2">FIPE de</th>
                <th className="px-1.5 py-2">FIPE até</th>
                <th className="px-1.5 py-2">Adesão própria</th>
                <th className="px-1.5 py-2">Participação</th>
                <th className="px-1.5 py-2 text-center">Rastreador</th>
                {planos.map((p) => (
                  <th key={p.id} className="px-1.5 py-2">
                    Mensal. {p.nome}
                  </th>
                ))}
                <th className="px-1.5 py-2">
                  <span className="sr-only">Tirar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={l.chave} className="border-t border-pessego-200 align-top">
                  <td className="px-1.5 py-1.5">
                    <CampoDinheiro className="w-[8.5rem]" valor={l.de} aoMudar={(v) => mudar(l.chave, { de: v })} />
                  </td>
                  <td className="px-1.5 py-1.5">
                    <CampoDinheiro className="w-[8.5rem]" valor={l.ate} aoMudar={(v) => mudar(l.chave, { ate: v })} />
                  </td>
                  <td className="px-1.5 py-1.5">
                    <CampoDinheiro
                      className="w-28"
                      valor={l.adesao}
                      placeholder="padrão"
                      aoMudar={(v) => mudar(l.chave, { adesao: v })}
                    />
                  </td>
                  <td className="px-1.5 py-1.5">
                    <div className="flex gap-1.5">
                      <Selecao
                        className="!w-32 shrink-0"
                        value={l.tipo}
                        aria-label={`Tipo de participação da linha ${i + 1}`}
                        onChange={(e) => mudar(l.chave, { tipo: e.target.value as Linha["tipo"] })}
                      >
                        <option value="fixa">Valor fixo</option>
                        <option value="percentual">% da FIPE</option>
                      </Selecao>
                      {l.tipo === "fixa" ? (
                        <CampoDinheiro
                          className="w-28 shrink-0"
                          valor={l.participacao}
                          aoMudar={(v) => mudar(l.chave, { participacao: v })}
                        />
                      ) : (
                        <div className="relative w-28 shrink-0">
                          <Entrada
                            value={l.percentual}
                            inputMode="decimal"
                            placeholder="7"
                            aria-label={`Percentual da participação da linha ${i + 1}`}
                            className="pr-7 text-right tabular-nums"
                            onChange={(e) => mudar(l.chave, { percentual: e.target.value.replace(/[^\d.,]/g, "") })}
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">
                            %
                          </span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-1.5 py-1.5 text-center">
                    <input
                      type="checkbox"
                      checked={l.rastreador}
                      aria-label={`Cobra rastreador na linha ${i + 1}`}
                      onChange={(e) => mudar(l.chave, { rastreador: e.target.checked })}
                      className="mt-3 h-4 w-4 accent-cola-800"
                    />
                  </td>
                  {planos.map((p) => (
                    <td key={p.id} className="px-2 py-1.5">
                      <CampoDinheiro
                        className="w-28"
                        valor={l.mensalidades[p.id] ?? null}
                        placeholder="não vende"
                        aoMudar={(v) => mudar(l.chave, { mensalidades: { ...l.mensalidades, [p.id]: v } })}
                      />
                    </td>
                  ))}
                  <td className="px-1.5 py-1.5">
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      className="mt-1"
                      onClick={() => tirar(l.chave)}
                      aria-label={`Tirar a faixa da linha ${i + 1}`}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Botao>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {alertas.length > 0 ? (
        <Aviso tipo="atencao">
          <ul className="list-disc space-y-0.5 pl-4">
            {alertas.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Aviso>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="secundario" onClick={incluir}>
          <Plus className="h-4 w-4" /> Incluir faixa
        </Botao>
        <Botao onClick={salvar} disabled={salvando || !alterado}>
          {salvando ? "Salvando…" : "Salvar faixas"}
        </Botao>
        {alterado && !salvando ? <span className="text-sm text-amber-700">Há alterações não salvas.</span> : null}
      </div>
      {retorno?.erro ? <Aviso tipo="erro">{retorno.erro}</Aviso> : null}
      {retorno?.ok ? <Aviso tipo="ok">{retorno.ok}</Aviso> : null}
    </div>
  );
}
