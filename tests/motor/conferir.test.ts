import { describe, expect, it } from "vitest";
import { conferir } from "@/lib/cotacao/conferir";
import { cotar } from "@/lib/motor";
import { casos, catalogo } from "./apoio";

// A tela de Conferência usa esta comparação: ela precisa aprovar o que está
// certo e apontar o campo exato quando algo muda.
describe("conferir", () => {
  it("não acha diferença nos 10 casos com o catálogo do dados.json", () => {
    for (const caso of casos) {
      expect(conferir(cotar(caso.entrada, catalogo), caso.esperado), caso.id).toEqual([]);
    }
  });

  it("aponta o campo e o plano quando um valor muda", () => {
    const comPlanos = casos.find((c) => Array.isArray(c.esperado.planos));
    if (!comPlanos) throw new Error("nenhum caso com planos");
    const resultado = structuredClone(cotar(comPlanos.entrada, catalogo)) as unknown as {
      regional: string;
      planos: { plano: string; mensalidade_final_centavos: number }[];
    };
    resultado.regional = "outra";
    resultado.planos[0].mensalidade_final_centavos += 1;

    const campos = conferir(resultado, comPlanos.esperado).map((d) => d.campo);
    expect(campos).toContain("regional");
    expect(campos).toContain(`${resultado.planos[0].plano}.mensalidade_final_centavos`);
  });

  it("aponta plano que falta", () => {
    const comPlanos = casos.find((c) => Array.isArray(c.esperado.planos) && (c.esperado.planos as unknown[]).length > 1);
    if (!comPlanos) throw new Error("nenhum caso com mais de um plano");
    const resultado = structuredClone(cotar(comPlanos.entrada, catalogo)) as unknown as { planos: unknown[] };
    resultado.planos.pop();
    expect(conferir(resultado, comPlanos.esperado).map((d) => d.campo)).toContain("planos (quais e em que ordem)");
  });
});
