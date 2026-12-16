import type { Metadata } from "next";
import { CircleCheck, CircleX } from "lucide-react";
import { Simulador } from "@/components/configuracao/simulador";
import { Aviso, CabecalhoDaPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { carregarCatalogo } from "@/lib/catalogo/carregar";
import { comoAdmin } from "@/lib/configuracao";
import { conferir, type Diferenca } from "@/lib/cotacao/conferir";
import { cotar } from "@/lib/motor";
import type { EntradaCotacao } from "@/lib/motor/tipos";

export const metadata: Metadata = { title: "Conferência" };

interface Caso {
  id: string;
  titulo: string;
  regras: string[];
  entrada: EntradaCotacao;
  esperado: Record<string, unknown>;
}

const mostrar = (valor: unknown) => (valor === undefined ? "(não veio)" : JSON.stringify(valor));

const ENTRADA_DE_EXEMPLO: EntradaCotacao = {
  data: "2026-12-14",
  base: "ligados-internos",
  uf: "SP",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
};

export default async function Conferencia() {
  const { db } = await comoAdmin();
  const { data } = await db
    .from("casos_de_conferencia")
    .select("id, titulo, regras, entrada, esperado")
    .order("ordem")
    .order("id");
  const casos = (data ?? []) as Caso[];

  let falha: string | null = null;
  let linhas: { caso: Caso; resultado: unknown; diferencas: Diferenca[] }[] = [];
  try {
    const catalogo = await carregarCatalogo(
      db,
      casos.map((c) => c.entrada?.marca).filter((m): m is string => typeof m === "string"),
    );
    linhas = casos.map((caso) => {
      const resultado = cotar(caso.entrada, catalogo);
      return { caso, resultado, diferencas: conferir(resultado, caso.esperado) };
    });
  } catch (e) {
    falha = e instanceof Error ? e.message : "Não foi possível carregar a configuração.";
  }
  const certos = linhas.filter((l) => l.diferencas.length === 0).length;

  return (
    <div>
      <CabecalhoDaPagina
        titulo="Conferência"
        descricao="Roda os casos de conferência com a configuração que está valendo agora e mostra, campo a campo, o que não bate."
      />

      {falha ? (
        <Aviso tipo="erro" className="mb-4">
          {falha}
        </Aviso>
      ) : null}

      {casos.length === 0 ? (
        <Vazio titulo="Nenhum caso de conferência importado.">Rode a importação do dados.json (npm run seed).</Vazio>
      ) : (
        <>
          <Aviso tipo={certos === linhas.length && !falha ? "ok" : "atencao"} className="mb-4">
            <strong>
              {certos} de {casos.length} casos batem ao centavo.
            </strong>{" "}
            {certos === linhas.length
              ? "O motor e a configuração estão de acordo com o esperado."
              : "Se você mudou preços, vigência ou composição na Configuração, é esperado que os casos antigos deixem de bater."}
          </Aviso>

          <div className="space-y-2">
            {linhas.map(({ caso, resultado, diferencas }) => {
              const bate = diferencas.length === 0;
              return (
                <Cartao key={caso.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {bate ? (
                      <CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
                    ) : (
                      <CircleX className="h-5 w-5 shrink-0 text-red-600" aria-hidden />
                    )}
                    <p className="min-w-0 flex-1 basis-64 font-medium text-cola-900">
                      {caso.id} — {caso.titulo}
                    </p>
                    <span className="flex flex-wrap gap-1">
                      {caso.regras.map((r) => (
                        <Selo key={r}>{r}</Selo>
                      ))}
                    </span>
                    <Selo tom={bate ? "verde" : "vermelho"}>{bate ? "Bate" : `${diferencas.length} diferenças`}</Selo>
                  </div>

                  {!bate ? (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[32rem] text-left text-sm">
                        <thead>
                          <tr className="text-xs text-slate-500">
                            <th className="py-1 pr-3 font-medium">Campo</th>
                            <th className="py-1 pr-3 font-medium">Esperado</th>
                            <th className="py-1 font-medium">O motor devolveu</th>
                          </tr>
                        </thead>
                        <tbody>
                          {diferencas.map((d) => (
                            <tr key={d.campo} className="border-t border-pessego-200 align-top">
                              <td className="py-1.5 pr-3 font-mono text-xs">{d.campo}</td>
                              <td className="py-1.5 pr-3 font-mono text-xs break-all text-emerald-800">{mostrar(d.esperado)}</td>
                              <td className="py-1.5 font-mono text-xs break-all text-red-700">{mostrar(d.obtido)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-cola-700">Ver entrada e resultado</summary>
                    <div className="mt-2 grid gap-3 lg:grid-cols-2">
                      <pre className="max-h-80 overflow-auto rounded-lg border border-pessego-200 bg-pessego-50 p-3 text-xs">
                        {JSON.stringify(caso.entrada, null, 2)}
                      </pre>
                      <pre className="max-h-80 overflow-auto rounded-lg border border-pessego-200 bg-pessego-50 p-3 text-xs">
                        {JSON.stringify(resultado, null, 2)}
                      </pre>
                    </div>
                  </details>
                </Cartao>
              );
            })}
          </div>
        </>
      )}

      <Cartao className="mt-6 p-4 sm:p-5">
        <h2 className="text-base font-semibold text-cola-900">Testar outra entrada</h2>
        <p className="mb-4 text-sm text-slate-600">
          Cole a entrada de qualquer caso, no mesmo formato do dados.json. O cálculo é o mesmo da tela de cotação.
        </p>
        <Simulador exemplo={JSON.stringify(casos[0]?.entrada ?? ENTRADA_DE_EXEMPLO, null, 2)} />
      </Cartao>
    </div>
  );
}
