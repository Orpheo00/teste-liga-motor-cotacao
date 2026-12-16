import { describe, expect, it } from "vitest";
import { cotar } from "@/lib/motor";
import { casos, catalogo } from "./apoio";

// Os 10 casos de conferência do dados.json, ao centavo.
// Cada campo do "esperado" precisa aparecer igual no resultado do motor.
describe("casos de conferência", () => {
  it("traz os 10 casos", () => {
    expect(casos).toHaveLength(10);
  });

  for (const caso of casos) {
    it(`${caso.id} — ${caso.titulo}`, () => {
      const resultado = cotar(caso.entrada, catalogo) as unknown as Record<string, unknown>;
      const { planos: planosEsperados, ...resto } = caso.esperado as {
        planos?: Record<string, unknown>[];
      } & Record<string, unknown>;

      for (const [campo, valor] of Object.entries(resto)) {
        expect(resultado[campo], campo).toEqual(valor);
      }

      if (planosEsperados) {
        const planos = resultado.planos as Record<string, unknown>[];
        expect(planos.map((p) => p.plano)).toEqual(planosEsperados.map((p) => p.plano));
        planosEsperados.forEach((esperado, i) => {
          for (const [campo, valor] of Object.entries(esperado)) {
            expect(planos[i][campo], `${esperado.plano}.${campo}`).toEqual(valor);
          }
        });
      }
    });
  }
});
