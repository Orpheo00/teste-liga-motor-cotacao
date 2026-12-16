"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { AlertTriangle, Check, CircleSlash, Radar } from "lucide-react";
import { calcularCotacao, gerarCotacao, type Previa } from "@/app/(app)/negociacoes/acoes-cotacao";
import { Aviso, Botao, Campo, Cartao, Entrada, Selecao, Selo, classesBotao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { cx, dataBr, percentualDeBps, reais } from "@/lib/formatos";
import type { PlanoCotado, ResultadoFora } from "@/lib/motor/tipos";

type PreviaOk = Extract<Previa, { ok: true }>;

interface Ajustes {
  data: string;
  base: string;
  plano: string | null;
  adicionais: Record<string, string[]>;
  adesoes: Record<string, number>;
  cupom_pct: number | null;
}

const CUPONS = [null, 5, 10, 15] as const;
const SERVICOS_VISIVEIS = 6;

// Erros causados por um ajuste: a prévia anterior continua na tela, com o aviso.
const ERROS_DE_AJUSTE = ["adicionais_conflitantes", "plano_indisponivel", "entrada_invalida"];

export function Cotador({
  negociacaoId,
  previaInicial,
  hoje,
  bases,
}: {
  negociacaoId: string;
  previaInicial: PreviaOk;
  hoje: string;
  /** Só para administrador: cotar por outra base. */
  bases?: { id: string; nome: string }[];
}) {
  const [ajustes, setAjustes] = useState<Ajustes>({
    data: previaInicial.data,
    base: previaInicial.base,
    plano: null,
    adicionais: {},
    adesoes: {},
    cupom_pct: null,
  });
  const [previa, setPrevia] = useState<PreviaOk>(previaInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [calculando, iniciarCalculo] = useTransition();
  const [gerando, iniciarGeracao] = useTransition();
  const pedido = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Guarda o ajuste e pede o cálculo ao servidor. O preço nunca é feito no navegador. */
  function aplicar(novos: Ajustes, atraso = 0) {
    setAjustes(novos);
    if (espera.current) clearTimeout(espera.current);
    const calcular = () => {
      const meu = ++pedido.current;
      iniciarCalculo(async () => {
        const r = await calcularCotacao(negociacaoId, novos);
        if (meu !== pedido.current) return;
        if (!r.ok) return setErro(r.erro);
        if (r.resultado.status === "erro" && ERROS_DE_AJUSTE.includes(r.resultado.erro)) {
          return setErro(r.resultado.mensagem);
        }
        setErro(null);
        setPrevia(r);
      });
    };
    if (atraso) espera.current = setTimeout(calcular, atraso);
    else calcular();
  }

  /** Mudar data ou base pode mudar os planos: as escolhas de plano recomeçam. */
  const recomecar = (mudanca: Partial<Ajustes>) =>
    aplicar({ ...ajustes, ...mudanca, plano: null, adicionais: {}, adesoes: {} });

  function gerar() {
    if (espera.current) clearTimeout(espera.current);
    iniciarGeracao(async () => {
      const r = await gerarCotacao(negociacaoId, ajustes);
      if (r?.erro) setErro(r.erro);
    });
  }

  function alternarAdicional(plano: string, adicional: string) {
    const atuais = ajustes.adicionais[plano] ?? [];
    const novos = atuais.includes(adicional) ? atuais.filter((a) => a !== adicional) : [...atuais, adicional];
    aplicar({ ...ajustes, adicionais: { ...ajustes.adicionais, [plano]: novos } });
  }

  function combinarAdesao(plano: string, centavos: number | null) {
    const adesoes = { ...ajustes.adesoes };
    if (centavos == null) delete adesoes[plano];
    else adesoes[plano] = centavos;
    aplicar({ ...ajustes, adesoes }, 500);
  }

  const { resultado, contexto } = previa;
  const ocupado = calculando || gerando;

  const opcoesAvancadas = (
    <details className="rounded-lg border border-areia-200 bg-areia-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium text-marinho-800">Data e base da cotação</summary>
      <div className="mt-3 space-y-3 pb-1">
        <Campo rotulo="Data da cotação" dica="Define a tabela vigente. O padrão é hoje.">
          <Entrada
            type="date"
            value={ajustes.data}
            onChange={(e) => e.target.value && recomecar({ data: e.target.value })}
          />
        </Campo>
        {ajustes.data !== hoje ? (
          <button type="button" className="text-xs text-marinho-600 underline" onClick={() => recomecar({ data: hoje })}>
            Voltar para hoje ({dataBr(hoje)})
          </button>
        ) : null}
        {bases?.length ? (
          <Campo rotulo="Base" dica="Só o administrador cota por outra base.">
            <Selecao value={ajustes.base} onChange={(e) => recomecar({ base: e.target.value })}>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
        ) : null}
      </div>
    </details>
  );

  const origem =
    resultado.status !== "erro" ? (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
        <Origem rotulo="Regional" valor={contexto.regional} />
        <Origem rotulo="Tabela" valor={contexto.tabela} />
        <Origem rotulo="Categoria" valor={contexto.categoria ?? "—"} />
        <Origem
          rotulo="Faixa FIPE"
          valor={resultado.status === "ok" ? `${reais(resultado.faixa[0])} a ${reais(resultado.faixa[1])}` : "—"}
        />
      </dl>
    ) : null;

  // --- Não dá para cotar ----------------------------------------------------
  if (resultado.status === "erro") {
    return (
      <div className="space-y-4">
        <Cartao className="p-5 sm:p-6">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="font-semibold text-marinho-900">Não dá para cotar ainda</h2>
              <p className="mt-1 text-sm text-slate-700">{resultado.mensagem}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/negociacoes/${negociacaoId}/editar?depois=cotar`} className={classesBotao("primario")}>
              Corrigir os dados
            </Link>
          </div>
        </Cartao>
        {opcoesAvancadas}
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      </div>
    );
  }

  // --- Fora da tabela -------------------------------------------------------
  if (resultado.status === "fora_da_tabela") {
    return (
      <div className="space-y-4">
        <Cartao className="p-5 sm:p-6">
          <div className="flex gap-3">
            <CircleSlash className="mt-0.5 h-5 w-5 shrink-0 text-ambar-600" />
            <div className="min-w-0">
              <Selo tom="ambar">Fora da tabela</Selo>
              <h2 className="mt-2 text-lg font-semibold text-marinho-900">{resultado.mensagem}</h2>
              <p className="mt-1 text-sm text-slate-700">{explicacaoDeFora(resultado)}</p>
            </div>
          </div>
          <div className="mt-4 border-t border-areia-200 pt-4">{origem}</div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Botao variante="destaque" onClick={gerar} disabled={ocupado}>
              {gerando ? "Gravando…" : "Gravar como fora da tabela"}
            </Botao>
            <Link href={`/negociacoes/${negociacaoId}/editar?depois=cotar`} className={classesBotao("secundario")}>
              Corrigir os dados do veículo
            </Link>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            A cotação fica registrada sem planos, com o motivo, para o histórico da negociação.
          </p>
        </Cartao>
        {opcoesAvancadas}
        {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      </div>
    );
  }

  // --- Cotação com planos ---------------------------------------------------
  const escolhido = resultado.planos.find((p) => p.plano === ajustes.plano) ?? null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-4">
        <Cartao className="p-4">{origem}</Cartao>

        <div
          className={cx(
            "grid gap-4 transition-opacity",
            resultado.planos.length > 1 && "md:grid-cols-2",
            calculando && "opacity-60",
          )}
        >
          {resultado.planos.map((plano) => (
            <CartaoDoPlano
              key={plano.plano}
              plano={plano}
              escolhido={ajustes.plano === plano.plano}
              conflitos={contexto.conflitos}
              adesaoCombinada={ajustes.adesoes[plano.plano]}
              aoEscolher={() =>
                aplicar({ ...ajustes, plano: ajustes.plano === plano.plano ? null : plano.plano })
              }
              aoAlternarAdicional={(adicional) => alternarAdicional(plano.plano, adicional)}
              aoCombinarAdesao={(centavos) => combinarAdesao(plano.plano, centavos)}
            />
          ))}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Cartao className="space-y-4 p-4 sm:p-5">
          <div>
            <p className="text-sm font-medium text-marinho-900">Cupom de desconto</p>
            <div className="mt-2 grid grid-cols-4 gap-1 rounded-lg border border-areia-300 bg-white p-1" role="group">
              {CUPONS.map((cupom) => (
                <button
                  key={cupom ?? "sem"}
                  type="button"
                  aria-pressed={ajustes.cupom_pct === cupom}
                  onClick={() => aplicar({ ...ajustes, cupom_pct: cupom })}
                  className={cx(
                    "rounded-md py-1.5 text-sm font-medium transition-colors",
                    ajustes.cupom_pct === cupom
                      ? "bg-marinho-900 text-white"
                      : "text-marinho-700 hover:bg-areia-100",
                  )}
                >
                  {cupom ? `${cupom}%` : "Sem"}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Desconta só da mensalidade, em todos os planos.</p>
          </div>

          <dl className="space-y-3 border-t border-areia-200 pt-4 text-sm">
            <Linha rotulo="Participação em evento" valor={reais(resultado.participacao.valor_centavos)}>
              {resultado.participacao.tipo === "percentual" && resultado.participacao.bps != null
                ? `${percentualDeBps(resultado.participacao.bps)} do valor FIPE`
                : "Valor fixo da faixa"}
            </Linha>
            <Linha rotulo="Adesão (uma vez)" valor={reais(resultado.adesao_final_centavos)}>
              {escolhido
                ? resultado.adesao_final_centavos !== resultado.adesao_original_centavos
                  ? `Combinada · tabela ${reais(resultado.adesao_original_centavos)}`
                  : "Valor de tabela"
                : "Valor de tabela · escolha um plano para combinar"}
            </Linha>
            <Linha rotulo="Rastreador" valor={resultado.cobra_rastreador ? "Exigido" : "Não exigido"}>
              {resultado.cobra_rastreador ? (
                <span className="inline-flex items-center gap-1">
                  <Radar className="h-3.5 w-3.5" /> Essa faixa exige rastreador
                </span>
              ) : null}
            </Linha>
            <Linha rotulo="Validade da proposta" valor={dataBr(resultado.valida_ate)}>
              7 dias a partir de {dataBr(ajustes.data)}
            </Linha>
          </dl>

          <div className="border-t border-areia-200 pt-4">
            {escolhido ? (
              <p className="text-sm text-slate-700">
                Plano escolhido: <strong className="text-marinho-900">{escolhido.nome}</strong> ·{" "}
                <strong className="text-marinho-900">{reais(escolhido.mensalidade_final_centavos)}</strong>/mês
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                Nenhum plano escolhido: a proposta mostra todos para o cliente decidir.
              </p>
            )}
            <Botao variante="destaque" tamanho="lg" className="mt-3 w-full" onClick={gerar} disabled={ocupado}>
              {gerando ? "Gerando…" : calculando ? "Calculando…" : "Gerar cotação"}
            </Botao>
            <p className="mt-2 text-xs text-slate-500">
              A cotação ganha um número e não muda mais, mesmo que a tabela mude.
            </p>
          </div>

          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
        </Cartao>

        {opcoesAvancadas}
      </aside>
    </div>
  );
}

function explicacaoDeFora(r: ResultadoFora): string {
  switch (r.motivo) {
    case "acima_do_teto":
      return `O teto dessa categoria é ${reais(r.teto_centavos ?? 0)}. Acima disso não há preço: não existe "cotar pelo teto".`;
    case "ano_nao_coberto":
      return `Para essa marca, a cobertura começa nos veículos de ${r.cobre_desde}.`;
    case "sem_faixa":
      return "Essa categoria de veículo não tem faixa de preço na tabela vigente.";
    default:
      return "A marca ou o modelo não está na lista de veículos da tabela vigente. Confira se está escrito como na FIPE.";
  }
}

function Origem({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-slate-500">{rotulo}</dt>
      <dd className="font-medium break-words text-marinho-900">
        {valor ?? "—"}
      </dd>
    </div>
  );
}

function Linha({ rotulo, valor, children }: { rotulo: string; valor: string; children?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-slate-600">{rotulo}</dt>
        <dd className="font-semibold text-marinho-900 tabular-nums">{valor}</dd>
      </div>
      {children ? <p className="mt-0.5 text-xs text-slate-500">{children}</p> : null}
    </div>
  );
}

function CartaoDoPlano({
  plano,
  escolhido,
  conflitos,
  adesaoCombinada,
  aoEscolher,
  aoAlternarAdicional,
  aoCombinarAdesao,
}: {
  plano: PlanoCotado;
  escolhido: boolean;
  conflitos: Record<string, string[]>;
  adesaoCombinada: number | undefined;
  aoEscolher: () => void;
  aoAlternarAdicional: (adicional: string) => void;
  aoCombinarAdesao: (centavos: number | null) => void;
}) {
  const temAjuste = plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;
  const marcados = plano.adicionais_marcados;
  const visiveis = plano.servicos.slice(0, SERVICOS_VISIVEIS);
  const restantes = plano.servicos.slice(SERVICOS_VISIVEIS);

  return (
    <Cartao className={cx("flex flex-col p-4 sm:p-5", escolhido && "border-marinho-700 ring-2 ring-marinho-700")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-marinho-900">{plano.nome}</h3>
          {plano.descricao ? <p className="text-sm text-slate-600">{plano.descricao}</p> : null}
        </div>
        {escolhido ? <Selo tom="azul">Escolhido</Selo> : null}
      </div>

      <div className="mt-4">
        <p className="flex items-baseline gap-1">
          <span className="font-display text-3xl font-semibold tracking-tight text-marinho-900 tabular-nums">
            {reais(plano.mensalidade_final_centavos)}
          </span>
          <span className="text-sm text-slate-500">/mês</span>
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {temAjuste ? (
            <>
              Tabela {reais(plano.mensalidade_original_centavos)}
              {plano.adicionais_centavos > 0 ? ` + adicionais ${reais(plano.adicionais_centavos)}` : ""}
              {plano.cupom_pct ? ` − cupom ${plano.cupom_pct}%` : ""}
            </>
          ) : (
            "Mensalidade de tabela"
          )}
        </p>
      </div>

      <Botao variante={escolhido ? "primario" : "secundario"} className="mt-4 w-full" onClick={aoEscolher}>
        {escolhido ? (
          <>
            <Check className="h-4 w-4" /> Plano escolhido
          </>
        ) : (
          "Escolher este plano"
        )}
      </Botao>

      {plano.adicionais.length > 0 ? (
        <fieldset className="mt-5 min-w-0">
          <legend className="text-sm font-medium text-marinho-900">Adicionais</legend>
          <ul className="mt-2 space-y-1.5">
            {plano.adicionais.map((adicional) => {
              const conflitaCom = (conflitos[adicional.adicional] ?? []).filter((c) => marcados.includes(c));
              const bloqueado = !adicional.marcado && conflitaCom.length > 0;
              return (
                <li key={adicional.adicional}>
                  <label
                    className={cx(
                      "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm",
                      adicional.marcado ? "border-marinho-300 bg-marinho-50" : "border-areia-200 bg-white",
                      bloqueado && "cursor-not-allowed opacity-55",
                    )}
                    title={bloqueado ? "Não pode ir junto com outro adicional já marcado" : undefined}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-marinho-800"
                        checked={adicional.marcado}
                        disabled={bloqueado}
                        onChange={() => aoAlternarAdicional(adicional.adicional)}
                      />
                      <span className="min-w-0 break-words">{adicional.nome}</span>
                    </span>
                    <span className="shrink-0 text-slate-600 tabular-nums">
                      {adicional.preco_centavos > 0 ? `+ ${reais(adicional.preco_centavos)}` : "Sem custo"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ) : null}

      <div className="mt-5">
        <Campo
          rotulo="Adesão combinada"
          dica={`De tabela: ${reais(plano.adesao_original_centavos)}. Deixe vazio para usar a de tabela.`}
        >
          <CampoDinheiro
            valor={adesaoCombinada ?? null}
            aoMudar={aoCombinarAdesao}
            placeholder={reais(plano.adesao_original_centavos).replace("R$ ", "")}
          />
        </Campo>
      </div>

      <div className="mt-5 border-t border-areia-200 pt-4">
        <p className="text-sm font-medium text-marinho-900">Serviços ({plano.qtd_servicos})</p>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
          {visiveis.map((s) => (
            <ItemDeServico key={s.servico} texto={s.texto} />
          ))}
        </ul>
        {restantes.length > 0 ? (
          <details className="mt-1.5 text-sm">
            <summary className="cursor-pointer text-marinho-600 hover:underline">
              e mais {restantes.length} serviços
            </summary>
            <ul className="mt-1.5 space-y-1.5 text-slate-700">
              {restantes.map((s) => (
                <ItemDeServico key={s.servico} texto={s.texto} />
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Cartao>
  );
}

function ItemDeServico({ texto }: { texto: string }) {
  return (
    <li className="flex gap-2">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span>{texto}</span>
    </li>
  );
}
