// Compara o resultado do motor com o esperado de um caso de conferência.
// Mesma regra dos testes: cada campo do "esperado" precisa aparecer igual no
// resultado; o que o motor devolve a mais não conta como diferença.

export interface Diferenca {
  campo: string;
  esperado: unknown;
  obtido: unknown;
}

function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => iguais(item, b[i]));
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const chaves = Object.keys(oa);
  return chaves.length === Object.keys(ob).length && chaves.every((c) => c in ob && iguais(oa[c], ob[c]));
}

export function conferir(resultado: unknown, esperado: Record<string, unknown>): Diferenca[] {
  const obtido = (resultado ?? {}) as Record<string, unknown>;
  const diferencas: Diferenca[] = [];
  const { planos: planosEsperados, ...resto } = esperado;

  for (const [campo, valor] of Object.entries(resto)) {
    if (!iguais(obtido[campo], valor)) diferencas.push({ campo, esperado: valor, obtido: obtido[campo] });
  }

  if (Array.isArray(planosEsperados)) {
    const planos = Array.isArray(obtido.planos) ? (obtido.planos as Record<string, unknown>[]) : [];
    const ordemEsperada = (planosEsperados as Record<string, unknown>[]).map((p) => p.plano);
    const ordemObtida = planos.map((p) => p.plano);
    if (!iguais(ordemObtida, ordemEsperada)) {
      diferencas.push({ campo: "planos (quais e em que ordem)", esperado: ordemEsperada, obtido: ordemObtida });
    }
    for (const esperadoDoPlano of planosEsperados as Record<string, unknown>[]) {
      const doMotor = planos.find((p) => p.plano === esperadoDoPlano.plano);
      if (!doMotor) continue;
      for (const [campo, valor] of Object.entries(esperadoDoPlano)) {
        if (!iguais(doMotor[campo], valor)) {
          diferencas.push({ campo: `${String(esperadoDoPlano.plano)}.${campo}`, esperado: valor, obtido: doMotor[campo] });
        }
      }
    }
  }
  return diferencas;
}
