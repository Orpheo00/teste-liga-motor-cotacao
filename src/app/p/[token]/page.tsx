import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Check, MessageCircle, Radar } from "lucide-react";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { BotaoDeTema } from "@/components/botao-de-tema";
import { Logo } from "@/components/logo";
import type { Retrato, RetratoPlano } from "@/lib/cotacao/retrato";
import {
  celularBr,
  cx,
  dataBr,
  dataHoraBr,
  ehUuid,
  linkWhatsApp,
  numeroCotacao,
  percentualDeBps,
  reais,
} from "@/lib/formatos";
import { MARCA } from "@/lib/marca";
import { hojeEmSaoPaulo } from "@/lib/motor/datas";
import { supabaseConfigurado } from "@/lib/supabase/env";
import { criarClientePublico } from "@/lib/supabase/publico";

// Proposta pública: abre sem login, pelo token do link. Tudo o que aparece aqui
// vem do retrato gravado na cotação — não consulta tabela de preço nenhuma.

interface Proposta {
  numero: number;
  data_cotacao: string;
  valida_ate: string | null;
  criada_em: string;
  retrato: Retrato;
}

const buscarProposta = cache(async (token: string): Promise<Proposta | null> => {
  if (!ehUuid(token) || !supabaseConfigurado()) return null;
  const { data, error } = await criarClientePublico().rpc("proposta_publica", { p_token: token });
  if (error || !data) return null;
  return data as Proposta;
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const proposta = await buscarProposta(token);
  if (!proposta) return { title: "Proposta não encontrada", robots: { index: false } };
  const { veiculo } = proposta.retrato;
  const titulo = `Proposta nº ${numeroCotacao(proposta.numero)} · ${MARCA.nomeCompleto}`;
  const descricao = `Proteção para ${veiculo.marca} ${veiculo.modelo}. Válida até ${dataBr(proposta.valida_ate)}.`;
  return {
    title: { absolute: titulo },
    description: descricao,
    robots: { index: false, follow: false },
    openGraph: { title: titulo, description: descricao, siteName: MARCA.nomeCompleto, type: "website" },
  };
}

const SERVICOS_VISIVEIS = 6;

export default async function PaginaDaProposta({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const proposta = await buscarProposta(token);
  if (!proposta) notFound();

  const r = proposta.retrato;
  const numero = numeroCotacao(proposta.numero);
  const vencida = proposta.valida_ate != null && proposta.valida_ate < hojeEmSaoPaulo();
  const escolhido = r.planos.find((p) => p.selecionado) ?? null;
  // O plano escolhido vem primeiro; os outros ficam como alternativa.
  const planos = [...r.planos].sort((a, b) => Number(b.selecionado) - Number(a.selecionado));
  const adesoesDiferentes = new Set(r.planos.map((p) => p.adesao_final_centavos)).size > 1;

  const primeiroNome = r.cliente.nome.trim().split(/\s+/)[0];
  const mensagem = vencida
    ? `Olá! A proposta nº ${numero} da ${MARCA.nome} venceu. Pode me enviar uma nova?`
    : escolhido
      ? `Olá! Vi a proposta nº ${numero} da ${MARCA.nome} e quero contratar o plano ${escolhido.nome}.`
      : `Olá! Vi a proposta nº ${numero} da ${MARCA.nome} e quero conversar sobre os planos.`;
  const whatsapp = linkWhatsApp(r.vendedor.whatsapp, mensagem);

  return (
    <div className="min-h-dvh bg-pagina pb-28 print:bg-superficie print:pb-0 sm:py-8 sm:pb-8">
      <article className="mx-auto max-w-3xl overflow-hidden bg-superficie shadow-lg ring-1 ring-neutro-200 print:shadow-none print:ring-0 sm:rounded-2xl">
        {/* Cabeçalho do documento */}
        <header className="bg-casco px-5 py-6 text-white sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <Logo claro />
            <div className="flex items-start gap-3">
              <div className="text-right">
                <p className="text-[11px] font-medium tracking-[0.14em] text-destaque-300 uppercase">Proposta</p>
                <p className="font-display text-2xl leading-tight font-semibold tabular-nums">nº {numero}</p>
              </div>
              <BotaoDeTema estilo="sobreEscuro" />
            </div>
          </div>
          <h1 className="mt-6 text-xl font-semibold sm:text-2xl">
            {primeiroNome}, esta é a proteção para o seu {r.veiculo.marca} {r.veiculo.modelo.split(" ")[0]}.
          </h1>
          <p className="mt-2 text-sm text-marca-200">
            Emitida em {dataBr(r.data_cotacao)} ·{" "}
            {vencida ? (
              <span className="font-semibold text-destaque-300">vencida em {dataBr(proposta.valida_ate)}</span>
            ) : (
              <>
                válida até <span className="font-semibold text-white">{dataBr(proposta.valida_ate)}</span>
              </>
            )}
          </p>
        </header>

        {vencida ? (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-700 sm:px-8" role="status">
            Esta proposta venceu. Os valores podem ter mudado: peça uma nova ao seu consultor.
          </div>
        ) : null}

        {/* Cliente e veículo */}
        <section className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-neutro-200 px-5 py-5 sm:grid-cols-4 sm:px-8">
          <Dado rotulo="Cliente" valor={r.cliente.nome} />
          <Dado
            rotulo="Veículo"
            valor={[r.veiculo.marca, r.veiculo.modelo].join(" ")}
            detalhe={[r.veiculo.ano_modelo, r.veiculo.placa ? `placa ${r.veiculo.placa}` : null].filter(Boolean).join(" · ")}
          />
          <Dado rotulo="Valor FIPE" valor={reais(r.veiculo.valor_fipe_centavos)} />
          <Dado rotulo="Circula em" valor={r.veiculo.uf_nome ?? r.regional.nome} />
        </section>

        {/* Planos */}
        <section className="px-5 py-6 sm:px-8">
          <h2 className="text-lg font-semibold text-marca-900">
            {r.planos.length > 1 ? "Planos para o seu veículo" : "Plano para o seu veículo"}
          </h2>
          {r.cupom_pct ? (
            <p className="mt-1 text-sm text-emerald-700">
              Cupom de {r.cupom_pct}% aplicado na mensalidade.
            </p>
          ) : null}
          <div className={cx("mt-4 grid gap-4", planos.length > 1 && "md:grid-cols-2")}>
            {planos.map((p) => (
              <PlanoDaProposta key={p.plano} plano={p} mostrarAdesao={adesoesDiferentes} />
            ))}
          </div>
        </section>

        {/* Adesão, participação e consultor */}
        <section className="grid gap-5 border-t border-neutro-200 bg-neutro-50 px-5 py-6 sm:grid-cols-3 sm:px-8 print:bg-superficie">
          <Dado
            rotulo="Adesão (uma vez)"
            valor={reais(r.adesao_final_centavos ?? 0)}
            detalhe={
              adesoesDiferentes && !escolhido
                ? "Varia conforme o plano"
                : "Paga na entrada, uma única vez"
            }
            grande
          />
          <Dado
            rotulo="Participação em evento"
            valor={reais(r.participacao?.valor_centavos ?? 0)}
            detalhe={
              r.participacao?.tipo === "percentual" && r.participacao.bps != null
                ? `${percentualDeBps(r.participacao.bps)} da FIPE · paga só se houver um evento`
                : "Valor fixo · paga só se houver um evento"
            }
            grande
          />
          <div>
            <p className="text-[11px] font-medium tracking-[0.12em] text-slate-500 uppercase">Seu consultor</p>
            <p className="mt-1 text-base font-semibold text-marca-900">{r.vendedor.nome}</p>
            {r.vendedor.whatsapp ? (
              <p className="text-sm text-slate-700">WhatsApp {celularBr(r.vendedor.whatsapp)}</p>
            ) : null}
            <p className="text-sm break-all text-slate-700">{r.vendedor.email}</p>
          </div>
        </section>

        {r.cobra_rastreador ? (
          <p className="flex items-center gap-2 border-t border-neutro-200 px-5 py-3 text-sm text-slate-700 sm:px-8">
            <Radar className="h-4 w-4 shrink-0 text-marca-600" />
            Para esse valor de veículo a proteção exige rastreador instalado.
          </p>
        ) : null}

        <footer className="border-t border-neutro-200 px-5 py-5 text-xs leading-relaxed text-slate-500 sm:px-8">
          <p>
            Proposta nº {numero}, emitida por {r.vendedor.nome} em {dataHoraBr(r.cotado_em)}. Valores calculados pela{" "}
            {r.tabela.nome} (regional {r.regional.nome}
            {r.categoria ? `, categoria ${r.categoria.nome}` : ""}) para o valor FIPE informado.{" "}
            {proposta.valida_ate ? `Válida até ${dataBr(proposta.valida_ate)}.` : ""}
          </p>
          <p className="mt-2">
            {MARCA.nomeCompleto} · {MARCA.lema}
          </p>
          <div className="nao-imprimir mt-4 flex flex-wrap gap-2">
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden h-10 items-center gap-2 rounded-lg bg-destaque-500 px-4 text-sm font-medium text-tinta hover:bg-destaque-600 sm:inline-flex"
              >
                <MessageCircle className="h-4 w-4" />
                {vencida ? "Pedir nova proposta" : escolhido ? `Quero o plano ${escolhido.nome}` : "Falar com o consultor"}
              </a>
            ) : null}
            <BotaoImprimir className="inline-flex h-10 items-center gap-2 rounded-lg border border-neutro-300 bg-superficie px-4 text-sm font-medium text-marca-900 hover:bg-neutro-100" />
          </div>
        </footer>
      </article>

      {/* No celular, o botão de falar com o consultor fica sempre à mão. */}
      {whatsapp ? (
        <div className="nao-imprimir fixed inset-x-0 bottom-0 border-t border-neutro-200 bg-superficie/95 p-3 backdrop-blur sm:hidden">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-destaque-500 text-base font-semibold text-tinta"
          >
            <MessageCircle className="h-5 w-5" />
            {vencida ? "Pedir nova proposta" : escolhido ? `Quero o plano ${escolhido.nome}` : "Falar com o consultor"}
          </a>
        </div>
      ) : null}
    </div>
  );
}

function Dado({
  rotulo,
  valor,
  detalhe,
  grande = false,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  grande?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium tracking-[0.12em] text-slate-500 uppercase">{rotulo}</p>
      <p className={cx("mt-1 font-semibold text-marca-900", grande ? "text-xl tabular-nums" : "text-sm")}>{valor}</p>
      {detalhe ? <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p> : null}
    </div>
  );
}

function PlanoDaProposta({ plano, mostrarAdesao }: { plano: RetratoPlano; mostrarAdesao: boolean }) {
  const marcados = plano.adicionais.filter((a) => a.marcado);
  const visiveis = plano.servicos.slice(0, SERVICOS_VISIVEIS);
  const restantes = plano.servicos.slice(SERVICOS_VISIVEIS);
  const comDesconto = plano.cupom_pct != null && plano.cupom_pct > 0;
  const semDesconto = plano.mensalidade_original_centavos + plano.adicionais_centavos;

  return (
    <div
      className={cx(
        "flex flex-col rounded-xl border p-4 sm:p-5 print:break-inside-avoid",
        plano.selecionado ? "border-marca-800 ring-2 ring-marca-800" : "border-neutro-300",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-marca-900">{plano.nome}</h3>
          {plano.descricao ? <p className="text-sm text-slate-600">{plano.descricao}</p> : null}
        </div>
        {plano.selecionado ? (
          <span className="shrink-0 rounded-full bg-marca-900 px-3 py-1 text-xs font-semibold text-sobre-marca">
            Escolhido
          </span>
        ) : null}
      </div>

      <p className="mt-4 flex items-baseline gap-1">
        <span className="font-display text-3xl font-semibold tracking-tight text-marca-900 tabular-nums">
          {reais(plano.mensalidade_final_centavos)}
        </span>
        <span className="text-sm text-slate-500">/mês</span>
      </p>
      {comDesconto ? (
        <p className="text-xs text-slate-500">
          De <span className="line-through">{reais(semDesconto)}</span> com {plano.cupom_pct}% de desconto
        </p>
      ) : null}
      {mostrarAdesao ? (
        <p className="mt-1 text-xs text-slate-600">Adesão neste plano: {reais(plano.adesao_final_centavos)}</p>
      ) : null}

      {marcados.length > 0 ? (
        <div className="mt-4 rounded-lg bg-marca-50 px-3 py-2.5 print:border print:border-neutro-300 print:bg-superficie">
          <p className="text-xs font-semibold tracking-wide text-marca-800 uppercase">Adicionais incluídos</p>
          <ul className="mt-1.5 space-y-1 text-sm text-marca-900">
            {marcados.map((a) => (
              <li key={a.adicional} className="flex justify-between gap-3">
                <span>{a.nome}</span>
                <span className="shrink-0 text-slate-600 tabular-nums">
                  {a.preco_centavos > 0 ? `+ ${reais(a.preco_centavos)}` : "sem custo"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
        {visiveis.map((texto) => (
          <Servico key={texto} texto={texto} />
        ))}
      </ul>
      {restantes.length > 0 ? (
        <details className="servicos-da-proposta mt-1.5 text-sm">
          <summary className="cursor-pointer font-medium text-marca-600 hover:underline">
            + e mais {restantes.length} serviços
          </summary>
          <ul className="mt-1.5 space-y-1.5 text-slate-700">
            {restantes.map((texto) => (
              <Servico key={texto} texto={texto} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function Servico({ texto }: { texto: string }) {
  return (
    <li className="flex gap-2">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span>{texto}</span>
    </li>
  );
}
