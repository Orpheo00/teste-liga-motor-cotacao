"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Aviso, Campo, Cartao, Entrada, Selecao } from "@/components/ui/basicos";
import { CampoDinheiro } from "@/components/ui/campo-dinheiro";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import type { OpcaoFipe, VeiculoFipe } from "@/lib/fipe/cliente";
import { celularBr, cx, placaBr } from "@/lib/formatos";
import type { AcaoDeFormulario } from "@/lib/formulario";
import type { TipoVeiculo } from "@/lib/motor/tipos";
import { NOMES_DE_TIPO, type Negociacao } from "@/lib/negociacoes/tipos";
import { UFS } from "@/lib/ufs";

type RespostaFipe = { opcoes?: OpcaoFipe[]; veiculo?: VeiculoFipe; erro?: string };

async function consultarFipe(parametros: Record<string, string>): Promise<RespostaFipe> {
  try {
    const resposta = await fetch(`/api/fipe?${new URLSearchParams(parametros)}`);
    return (await resposta.json()) as RespostaFipe;
  } catch {
    return { erro: "Sem conexão com a tabela FIPE. Preencha os dados do veículo à mão." };
  }
}

/**
 * Busca na FIPE: marca -> modelo -> ano. É um atalho: preenche os campos do
 * veículo, que continuam editáveis. Se a FIPE recusar, o formulário segue à mão.
 */
function BuscaFipe({ tipo, aoEscolher }: { tipo: TipoVeiculo; aoEscolher: (v: VeiculoFipe) => void }) {
  const [marcas, setMarcas] = useState<OpcaoFipe[] | null>(null);
  const [modelos, setModelos] = useState<OpcaoFipe[]>([]);
  const [anos, setAnos] = useState<OpcaoFipe[]>([]);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState("");
  const [filtro, setFiltro] = useState("");
  const [carregando, setCarregando] = useState<"marcas" | "modelos" | "anos" | "valor" | null>("marcas");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    consultarFipe({ tipo }).then((r) => {
      if (!vivo) return;
      setMarcas(r.opcoes ?? []);
      setErro(r.erro ?? null);
      setCarregando(null);
    });
    return () => {
      vivo = false;
    };
  }, [tipo]);

  async function escolherMarca(codigo: string) {
    setMarca(codigo);
    setModelo("");
    setAno("");
    setModelos([]);
    setAnos([]);
    setFiltro("");
    if (!codigo) return;
    setCarregando("modelos");
    const r = await consultarFipe({ tipo, marca: codigo });
    setModelos(r.opcoes ?? []);
    setErro(r.erro ?? null);
    setCarregando(null);
  }

  async function escolherModelo(codigo: string) {
    setModelo(codigo);
    setAno("");
    setAnos([]);
    if (!codigo) return;
    setCarregando("anos");
    const r = await consultarFipe({ tipo, marca, modelo: codigo });
    setAnos(r.opcoes ?? []);
    setErro(r.erro ?? null);
    setCarregando(null);
  }

  async function escolherAno(codigo: string) {
    setAno(codigo);
    if (!codigo) return;
    setCarregando("valor");
    const r = await consultarFipe({ tipo, marca, modelo, ano: codigo });
    setErro(r.erro ?? null);
    setCarregando(null);
    if (r.veiculo) aoEscolher(r.veiculo);
  }

  const termo = filtro.trim().toLowerCase();
  const modelosFiltrados = termo ? modelos.filter((m) => m.nome.toLowerCase().includes(termo)) : modelos;

  return (
    <div className="rounded-lg border border-marinho-100 bg-marinho-50/60 p-3 sm:p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-marinho-900">
        <Search className="h-4 w-4 text-marinho-500" />
        Buscar na tabela FIPE
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Campo rotulo="Marca">
          <Selecao
            value={marca}
            onChange={(e) => escolherMarca(e.target.value)}
            disabled={!marcas?.length}
            aria-busy={carregando === "marcas"}
          >
            <option value="">{carregando === "marcas" ? "Carregando…" : "Escolha a marca"}</option>
            {marcas?.map((m) => (
              <option key={m.codigo} value={m.codigo}>
                {m.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Modelo">
          {modelos.length > 12 ? (
            <Entrada
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Filtrar: ex. Creta"
              className="mb-1.5"
              aria-label="Filtrar modelos"
            />
          ) : null}
          <Selecao value={modelo} onChange={(e) => escolherModelo(e.target.value)} disabled={!modelos.length}>
            <option value="">
              {carregando === "modelos"
                ? "Carregando…"
                : modelos.length
                  ? `Escolha o modelo (${modelosFiltrados.length})`
                  : "Escolha a marca antes"}
            </option>
            {modelosFiltrados.map((m) => (
              <option key={m.codigo} value={m.codigo}>
                {m.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Ano">
          <Selecao value={ano} onChange={(e) => escolherAno(e.target.value)} disabled={!anos.length}>
            <option value="">
              {carregando === "anos" ? "Carregando…" : anos.length ? "Escolha o ano" : "Escolha o modelo antes"}
            </option>
            {anos.map((a) => (
              <option key={a.codigo} value={a.codigo}>
                {a.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>
      {carregando === "valor" ? <p className="mt-2 text-xs text-slate-600">Buscando o valor…</p> : null}
      {erro ? (
        <Aviso tipo="atencao" className="mt-3">
          {erro}
        </Aviso>
      ) : null}
    </div>
  );
}

export function FormularioNegociacao({
  acao,
  inicial,
  bases,
  baseInicial,
  depois,
  rotuloDoBotao,
}: {
  acao: AcaoDeFormulario;
  inicial?: Partial<Negociacao>;
  /** Só para administrador: escolher a base da negociação. */
  bases?: { id: string; nome: string }[];
  baseInicial?: string | null;
  depois?: "cotar" | "detalhe";
  rotuloDoBotao: string;
}) {
  const [tipo, setTipo] = useState<TipoVeiculo>(inicial?.veiculo_tipo ?? "carro");
  const [marca, setMarca] = useState(inicial?.veiculo_marca ?? "");
  const [modelo, setModelo] = useState(inicial?.veiculo_modelo ?? "");
  const [ano, setAno] = useState(inicial?.veiculo_ano ? String(inicial.veiculo_ano) : "");
  const [valor, setValor] = useState<number | null>(
    inicial?.valor_fipe_centavos != null ? Number(inicial.valor_fipe_centavos) : null,
  );
  const [fipe, setFipe] = useState({
    codigo: inicial?.fipe_codigo ?? "",
    referencia: inicial?.fipe_referencia ?? "",
  });
  const [celular, setCelular] = useState(celularBr(inicial?.cliente_celular));
  const [placa, setPlaca] = useState(inicial?.veiculo_placa ?? "");

  function preencherDaFipe(v: VeiculoFipe) {
    setMarca(v.marca);
    setModelo(v.modelo);
    setAno(v.ano_modelo ? String(v.ano_modelo) : "");
    setValor(v.valor_fipe_centavos);
    setFipe({ codigo: v.codigo_fipe ?? "", referencia: v.referencia ?? "" });
  }

  function trocarTipo(novo: TipoVeiculo) {
    if (novo === tipo) return;
    setTipo(novo);
    setMarca("");
    setModelo("");
    setAno("");
    setValor(null);
    setFipe({ codigo: "", referencia: "" });
  }

  // Digitar à mão desliga o vínculo com o código FIPE buscado.
  const soltarFipe = () => setFipe({ codigo: "", referencia: "" });

  return (
    <Formulario acao={acao} className="space-y-6">
      <input type="hidden" name="depois" value={depois ?? "detalhe"} />
      <input type="hidden" name="veiculo_tipo" value={tipo} />
      <input type="hidden" name="fipe_codigo" value={fipe.codigo} />
      <input type="hidden" name="fipe_referencia" value={fipe.referencia} />

      <Cartao className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-marinho-900">1. Cliente</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome" className="sm:col-span-2">
            <Entrada name="cliente_nome" defaultValue={inicial?.cliente_nome ?? ""} required autoComplete="off" />
          </Campo>
          <Campo rotulo="Celular (WhatsApp)">
            <Entrada
              name="cliente_celular"
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
              onBlur={() => setCelular((c) => celularBr(c))}
              inputMode="tel"
              placeholder="(11) 99999-0000"
              required
              autoComplete="off"
            />
          </Campo>
          <Campo rotulo="E-mail" dica="Opcional">
            <Entrada type="email" name="cliente_email" defaultValue={inicial?.cliente_email ?? ""} autoComplete="off" />
          </Campo>
        </div>
      </Cartao>

      <Cartao className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-marinho-900">2. Veículo</h2>

        <div className="mt-4 inline-flex rounded-lg border border-areia-300 bg-white p-1" role="group" aria-label="Tipo do veículo">
          {(Object.keys(NOMES_DE_TIPO) as TipoVeiculo[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => trocarTipo(t)}
              aria-pressed={tipo === t}
              className={cx(
                "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                tipo === t ? "bg-marinho-900 text-white" : "text-marinho-700 hover:bg-areia-100",
              )}
            >
              {NOMES_DE_TIPO[t]}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <BuscaFipe key={tipo} tipo={tipo} aoEscolher={preencherDaFipe} />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-6">
          <Campo rotulo="Marca" className="sm:col-span-2">
            <Entrada
              name="veiculo_marca"
              value={marca}
              onChange={(e) => {
                setMarca(e.target.value);
                soltarFipe();
              }}
              required
              autoComplete="off"
            />
          </Campo>
          <Campo rotulo="Modelo" className="sm:col-span-4" dica="Escreva como aparece na tabela FIPE.">
            <Entrada
              name="veiculo_modelo"
              value={modelo}
              onChange={(e) => {
                setModelo(e.target.value);
                soltarFipe();
              }}
              required
              autoComplete="off"
            />
          </Campo>
          <Campo rotulo="Ano do modelo" className="sm:col-span-2">
            <Entrada
              name="veiculo_ano"
              value={ano}
              onChange={(e) => setAno(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="2020"
              autoComplete="off"
            />
          </Campo>
          <Campo
            rotulo="Valor FIPE"
            className="sm:col-span-2"
            dica={fipe.referencia ? `FIPE de ${fipe.referencia}` : "Pode digitar à mão."}
          >
            <CampoDinheiro name="valor_fipe_centavos" valor={valor} aoMudar={setValor} obrigatorio />
          </Campo>
          <Campo rotulo="Placa" className="sm:col-span-2" dica="Opcional">
            <Entrada
              name="veiculo_placa"
              value={placa}
              onChange={(e) => setPlaca(placaBr(e.target.value))}
              placeholder="ABC1D23"
              autoComplete="off"
            />
          </Campo>
          <Campo
            rotulo="Estado onde circula"
            className="sm:col-span-3"
            dica="Define a regional e a tabela de preços."
          >
            <Selecao name="uf" defaultValue={inicial?.uf ?? ""}>
              <option value="">Escolha o estado</option>
              {UFS.map((u) => (
                <option key={u.sigla} value={u.sigla}>
                  {u.nome} ({u.sigla})
                </option>
              ))}
            </Selecao>
          </Campo>
          {bases?.length ? (
            <Campo rotulo="Base" className="sm:col-span-3" dica="A equipe de vendas desta negociação.">
              <Selecao name="base_id" defaultValue={inicial?.base_id ?? baseInicial ?? ""}>
                {bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
          ) : null}
        </div>
      </Cartao>

      <div className="flex justify-end">
        <BotaoEnviar tamanho="lg" variante="destaque" className="w-full sm:w-auto">
          {rotuloDoBotao}
        </BotaoEnviar>
      </div>
    </Formulario>
  );
}
