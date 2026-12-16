import { describe, expect, it } from "vitest";
import {
  aplicarCupom,
  cotar,
  dividirMeioParaCima,
  hojeEmSaoPaulo,
  normalizar,
  percentualBps,
  somarDias,
  type Resultado,
  type ResultadoErro,
  type ResultadoFora,
  type ResultadoOk,
} from "@/lib/motor";
import { catalogo, copiaDoCatalogo, entradaBase } from "./apoio";

const ok = (r: Resultado): ResultadoOk => {
  expect(r.status, JSON.stringify(r)).toBe("ok");
  return r as ResultadoOk;
};
const fora = (r: Resultado): ResultadoFora => {
  expect(r.status, JSON.stringify(r)).toBe("fora_da_tabela");
  return r as ResultadoFora;
};
const erro = (r: Resultado): ResultadoErro => {
  expect(r.status, JSON.stringify(r)).toBe("erro");
  return r as ResultadoErro;
};

// Casos que os 10 de conferência não exercitam: regras que só aparecem com
// outros dados (base de uma regional, conflito, adesão por faixa…).

describe("R1 a R3 — regional", () => {
  it("R1: estado em minúscula e com espaço vale igual", () => {
    expect(ok(cotar(entradaBase({ uf: " sp " }), catalogo)).regional).toBe("sudeste");
  });

  it("R1: estado fora de qualquer regional", () => {
    expect(erro(cotar(entradaBase({ uf: "XX" }), catalogo)).erro).toBe("uf_sem_regional");
  });

  it("R2: sem estado, base com várias regionais pede o estado", () => {
    const r = erro(cotar(entradaBase({ uf: null }), catalogo));
    expect(r.erro).toBe("uf_obrigatoria");
    expect(r.mensagem).toBe("Escolha o estado de circulação");
  });

  it("R2: sem estado, base com uma regional só usa a dela", () => {
    const c = copiaDoCatalogo();
    c.bases.find((b) => b.id === "parceiros-b")!.regionais = ["sul"];
    const r = ok(cotar(entradaBase({ base: "parceiros-b", uf: undefined }), c));
    expect(r.regional).toBe("sul");
    expect(r.tabela).toBe("sul-2026-09-30");
  });

  it("R3: base que não atende a regional do estado", () => {
    const c = copiaDoCatalogo();
    c.bases.find((b) => b.id === "parceiros-b")!.regionais = ["sul"];
    expect(erro(cotar(entradaBase({ base: "parceiros-b", uf: "SP" }), c)).erro).toBe(
      "regional_fora_da_base",
    );
  });

  it("R3: base que não existe", () => {
    expect(erro(cotar(entradaBase({ base: "nao-existe" }), catalogo)).erro).toBe("base_inexistente");
  });
});

describe("R4 — tabela vigente", () => {
  it("as duas pontas da vigência valem", () => {
    expect(ok(cotar(entradaBase({ data: "2026-09-18" }), catalogo)).tabela).toBe("sudeste-2026-09-18");
    expect(ok(cotar(entradaBase({ data: "2026-09-29" }), catalogo)).tabela).toBe("sudeste-2026-09-18");
    expect(ok(cotar(entradaBase({ data: "2026-09-30" }), catalogo)).tabela).toBe("sudeste-2026-09-30");
  });

  it("antes da primeira tabela não há tabela vigente", () => {
    expect(erro(cotar(entradaBase({ data: "2026-09-17" }), catalogo)).erro).toBe("sem_tabela_vigente");
    expect(erro(cotar(entradaBase({ data: "2026-09-29", uf: "PR" }), catalogo)).erro).toBe(
      "sem_tabela_vigente",
    );
  });

  it("se mais de uma servir, vale a de vigente_de mais recente", () => {
    const c = copiaDoCatalogo();
    c.tabelas.find((t) => t.id === "sudeste-2026-09-18")!.vigente_ate = null;
    expect(ok(cotar(entradaBase(), c)).tabela).toBe("sudeste-2026-09-30");
    expect(ok(cotar(entradaBase({ data: "2026-09-25" }), c)).tabela).toBe("sudeste-2026-09-18");
  });
});

describe("R5 a R9 — categoria do veículo", () => {
  it("R7: normalização dos exemplos do playbook", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("Citroën")).toBe("CITROEN");
  });

  it("R8: família decide a categoria (T-Cross caminhonete, Gol carro)", () => {
    const vw = { marca: "VW - VolksWagen", valor_fipe_centavos: 8000000, ano_modelo: 2020 };
    expect(
      ok(cotar(entradaBase({ ...vw, modelo: "T-Cross Sense 200 TSI 1.0 Flex 12V 5p Aut." }), catalogo))
        .categoria,
    ).toBe("caminhonete_especial");
    expect(
      ok(cotar(entradaBase({ ...vw, modelo: "Gol City (Trend) 1.0 Mi Total Flex 8V 4p" }), catalogo))
        .categoria,
    ).toBe("carro");
  });

  it("R8: versão igual ao modelo vence família de outra categoria", () => {
    const c = copiaDoCatalogo();
    const lista = c.listas_de_veiculos["sudeste-2026-09-30"];
    lista.importado.push({
      marca: "Hyundai",
      ano_minimo: null,
      familias: [],
      versoes: ["CRETA ATTITUDE 1.6 16V FLEX AUT."],
    });
    // "Creta" entra em carro pela família; a versão exata em importado vence.
    expect(ok(cotar(entradaBase(), c)).categoria).toBe("importado");
  });

  it("R8: entre famílias, vence a mais longa", () => {
    const c = copiaDoCatalogo();
    const lista = c.listas_de_veiculos["sudeste-2026-09-30"];
    lista.carro.push({ marca: "Teste", ano_minimo: null, familias: ["ALFA"], versoes: [] });
    lista.importado.push({ marca: "TESTE", ano_minimo: null, familias: ["ALFA ROMEU"], versoes: [] });
    const r = ok(cotar(entradaBase({ marca: "teste", modelo: "Alfa Romeu 2.0" }), c));
    expect(r.categoria).toBe("importado");
    expect(ok(cotar(entradaBase({ marca: "teste", modelo: "Alfa 1.0" }), c)).categoria).toBe("carro");
  });

  it("R8: empate entre categorias vence a de menor desempate", () => {
    // Na tabela antiga do Sudeste a mesma versão aparece em mais de uma categoria.
    const antiga = catalogo.listas_de_veiculos["sudeste-2026-09-18"];
    const fiatCarro = antiga.carro.find((m) => normalizar(m.marca) === "FIAT")!;
    const fiatImportado = antiga.importado.find((m) => normalizar(m.marca) === "FIAT")!;
    const repetida = fiatCarro.versoes.find((v) =>
      fiatImportado.versoes.some((i) => normalizar(i) === normalizar(v)),
    )!;
    expect(repetida).toBeTruthy();
    const r = cotar(
      entradaBase({ data: "2026-09-25", marca: "Fiat", modelo: repetida, valor_fipe_centavos: 5000000 }),
      catalogo,
    );
    // importado (desempate 3) vence carro (desempate 4)
    expect(ok(r).categoria).toBe("importado");
  });

  it("R8: marca fora da lista não tem plano", () => {
    const r = fora(cotar(entradaBase({ marca: "Marca Inexistente" }), catalogo));
    expect(r.motivo).toBe("nao_coberto");
    expect(r.mensagem).toBe("Sem plano disponível para esse veículo");
    expect(r.categoria).toBeNull();
  });

  it("R5: moto só é procurada na lista de motos", () => {
    // Honda existe em carro e em moto; CB 500F só na de moto.
    expect(fora(cotar(entradaBase({ marca: "Honda", modelo: "CB 500F" }), catalogo)).motivo).toBe(
      "nao_coberto",
    );
  });

  it("R9: veículo mais velho que o ano mínimo da marca", () => {
    const ford = { marca: "Ford", modelo: "Fiesta 1.0", valor_fipe_centavos: 1200000 };
    const r = fora(cotar(entradaBase({ ...ford, ano_modelo: 1992 }), catalogo));
    expect(r.motivo).toBe("ano_nao_coberto");
    expect(r.cobre_desde).toBe(1993);
    expect(r.categoria).toBe("carro");
    expect(cotar(entradaBase({ ...ford, ano_modelo: 1993 }), catalogo).status).toBe("ok");
  });

  it("R9: sem ano informado, não confere", () => {
    const r = cotar(
      entradaBase({ marca: "Ford", modelo: "Fiesta 1.0", valor_fipe_centavos: 1200000, ano_modelo: null }),
      catalogo,
    );
    expect(r.status).toBe("ok");
  });
});

describe("R10 e R11 — faixa e teto", () => {
  it("R10: as duas pontas são da faixa", () => {
    expect(ok(cotar(entradaBase({ valor_fipe_centavos: 7000000 }), catalogo)).faixa[1]).toBe(7000000);
    expect(ok(cotar(entradaBase({ valor_fipe_centavos: 7000001 }), catalogo)).faixa[0]).toBe(7000001);
    expect(ok(cotar(entradaBase({ valor_fipe_centavos: 0 }), catalogo)).faixa).toEqual([0, 1500000]);
  });

  it("R11: no teto ainda cota; um centavo acima, não", () => {
    expect(cotar(entradaBase({ valor_fipe_centavos: 15000000 }), catalogo).status).toBe("ok");
    const r = fora(cotar(entradaBase({ valor_fipe_centavos: 15000001 }), catalogo));
    expect(r.motivo).toBe("acima_do_teto");
    expect(r.teto_centavos).toBe(15000000);
    expect(r.categoria).toBe("carro");
  });

  it("R11: o teto da moto é R$ 80 mil", () => {
    const moto = { tipo: "moto" as const, marca: "HONDA", modelo: "CB 500F" };
    const r = fora(cotar(entradaBase({ ...moto, valor_fipe_centavos: 8000001 }), catalogo));
    expect(r.teto_centavos).toBe(8000000);
  });

  it("R10: caminhão vai direto para a categoria e sai sem faixa", () => {
    const r = fora(
      cotar(entradaBase({ tipo: "caminhao", marca: "Scania", modelo: "R 450", valor_fipe_centavos: 50000000 }), catalogo),
    );
    expect(r.motivo).toBe("sem_faixa");
    expect(r.categoria).toBe("caminhao");
  });

  it("R10: van é encontrada na lista mas não tem faixa", () => {
    const lista = catalogo.listas_de_veiculos["sudeste-2026-09-30"];
    const marca = lista.van.find((m) => m.versoes.length > 0)!;
    const r = fora(cotar(entradaBase({ marca: marca.marca, modelo: marca.versoes[0] }), catalogo));
    expect(r.motivo).toBe("sem_faixa");
    expect(r.categoria).toBe("van");
  });
});

describe("R12 e R13 — planos", () => {
  it("R12: plano que não atende a regional não aparece", () => {
    const c = copiaDoCatalogo();
    c.planos.find((p) => p.id === "essencial")!.regionais = ["sul"];
    expect(ok(cotar(entradaBase(), c)).planos.map((p) => p.plano)).toEqual(["principal"]);
  });

  it("R12: a ordem dos planos segue `ordem`", () => {
    const c = copiaDoCatalogo();
    c.planos.find((p) => p.id === "principal")!.ordem = 1;
    expect(ok(cotar(entradaBase(), c)).planos.map((p) => p.plano)).toEqual(["principal", "essencial"]);
  });

  it("R13: faixa sem nenhum plano", () => {
    const c = copiaDoCatalogo();
    for (const p of c.planos) p.regionais = p.regionais.filter((r) => r !== "sudeste");
    expect(erro(cotar(entradaBase(), c)).erro).toBe("sem_plano_na_faixa");
  });

  it("R13: plano escolhido que não apareceu", () => {
    expect(erro(cotar(entradaBase({ plano: "motocicleta" }), catalogo)).erro).toBe("plano_indisponivel");
  });
});

describe("R14 a R17 — adesão, participação e arredondamento", () => {
  it("R14: adesão da faixa vence a padrão da tabela", () => {
    const c = copiaDoCatalogo();
    const tabela = c.tabelas.find((t) => t.id === "sudeste-2026-09-30")!;
    tabela.faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 7000001)!.adesao_centavos = 19900;
    const r = ok(cotar(entradaBase(), c));
    expect(r.adesao_original_centavos).toBe(19900);
    expect(r.planos.every((p) => p.adesao_original_centavos === 19900)).toBe(true);
  });

  it("R15 e R17: exemplos do playbook", () => {
    expect(percentualBps(7782900, 700)).toBe(544803);
    expect(percentualBps(2580150, 700)).toBe(180611); // 1.806,105 -> 1.806,11
    expect(aplicarCupom(26467, 10)).toBe(23820); // 238,203 -> 238,20
  });

  it("R17: meio centavo sobe; abaixo disso, desce", () => {
    expect(dividirMeioParaCima(5, 10)).toBe(1);
    expect(dividirMeioParaCima(4, 10)).toBe(0);
    expect(dividirMeioParaCima(15, 10)).toBe(2);
    expect(dividirMeioParaCima(1806105, 1000)).toBe(1806);
    expect(aplicarCupom(10010, 5)).toBe(9510); // 95,095 -> 95,10
  });

  it("R16: rastreador vem da faixa", () => {
    const c = copiaDoCatalogo();
    const tabela = c.tabelas.find((t) => t.id === "sudeste-2026-09-30")!;
    tabela.faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 7000001)!.cobra_rastreador = true;
    expect(ok(cotar(entradaBase(), c)).cobra_rastreador).toBe(true);
  });
});

describe("R18 a R21 — serviços e adicionais", () => {
  it("R18: composição muda por regional e o detalhe entra no texto", () => {
    const sudeste = ok(cotar(entradaBase(), catalogo)).planos[0];
    const sul = ok(cotar(entradaBase({ uf: "PR" }), catalogo)).planos[0];
    expect(sudeste.qtd_servicos).toBe(19);
    expect(sul.qtd_servicos).toBe(21);
    expect(sudeste.servicos.some((s) => s.servico === "carro_reserva_7_dias")).toBe(false);
    const guincho = sudeste.servicos.find((s) => s.servico === "guincho_reboque")!;
    expect(guincho.texto).toBe(
      "Guincho/Reboque (até 24 utilizações por ano, consulte regras) — 200km de ida e 200km de volta",
    );
  });

  it("R19: adicional fora da composição é ignorado", () => {
    const r = ok(cotar(entradaBase({ adicionais: { essencial: ["nao_existe", "vidros_75"] } }), catalogo));
    expect(r.planos[0].adicionais_marcados).toEqual(["vidros_75"]);
    expect(r.planos[0].adicionais_centavos).toBe(6000);
  });

  it("R19: vale o preço da composição, não o do cadastro", () => {
    const c = copiaDoCatalogo();
    c.planos.find((p) => p.id === "essencial")!.composicao.sudeste.adicionais[2].preco_centavos = 7500;
    const r = ok(cotar(entradaBase({ adicionais: { essencial: ["vidros_75"] } }), c));
    expect(r.planos[0].adicionais_centavos).toBe(7500);
  });

  it("R20: cada plano tem os seus marcados e a original não muda", () => {
    const r = ok(
      cotar(entradaBase({ adicionais: { essencial: ["vidros_75"], principal: ["terceiros_mais_20_mil"] } }), catalogo),
    );
    const [essencial, principal] = r.planos;
    expect(essencial.mensalidade_original_centavos).toBe(27505);
    expect(essencial.mensalidade_final_centavos).toBe(27505 + 6000);
    expect(principal.mensalidade_final_centavos).toBe(32905 + 4000);
    expect(essencial.adesao_final_centavos).toBe(24999);
  });

  it("R21: adicionais que se excluem dão erro, nos dois sentidos", () => {
    const c = copiaDoCatalogo();
    c.adicionais.find((a) => a.id === "carro_reserva_mais_15_dias")!.conflita_com = ["carro_reserva_mais_30_dias"];
    const juntos = ["carro_reserva_mais_30_dias", "carro_reserva_mais_15_dias"];
    expect(erro(cotar(entradaBase({ adicionais: { principal: juntos } }), c)).erro).toBe(
      "adicionais_conflitantes",
    );
    // em planos diferentes, pode
    expect(
      cotar(
        entradaBase({
          adicionais: { essencial: ["carro_reserva_mais_15_dias"], principal: ["carro_reserva_mais_30_dias"] },
        }),
        c,
      ).status,
    ).toBe("ok");
  });
});

describe("R22 a R25 — cupom, adesão combinada e validade", () => {
  it("R22: cupom incide sobre tabela + adicionais, em todos os planos", () => {
    const r = ok(cotar(entradaBase({ cupom_pct: 15, adicionais: { essencial: ["vidros_75"] } }), catalogo));
    expect(r.planos[0].mensalidade_final_centavos).toBe(aplicarCupom(27505 + 6000, 15));
    expect(r.planos[1].mensalidade_final_centavos).toBe(aplicarCupom(32905, 15));
    expect(r.adesao_final_centavos).toBe(24999);
    expect(r.participacao.valor_centavos).toBe(544803);
  });

  it("R22: outro percentual é entrada inválida", () => {
    for (const cupom of [0, 7, 20, 10.5, -5]) {
      expect(erro(cotar(entradaBase({ cupom_pct: cupom }), catalogo)).erro).toBe("entrada_invalida");
    }
  });

  it("R23: adesão combinada por plano; a da cotação é a do plano escolhido", () => {
    const adesoes = { essencial: 0, principal: 15000 };
    const semPlano = ok(cotar(entradaBase({ adesoes }), catalogo));
    expect(semPlano.adesao_final_centavos).toBe(24999);
    expect(semPlano.planos[0].adesao_original_centavos).toBe(24999);
    expect(semPlano.planos[0].adesao_final_centavos).toBe(0);
    expect(ok(cotar(entradaBase({ adesoes, plano: "principal" }), catalogo)).adesao_final_centavos).toBe(15000);
    expect(ok(cotar(entradaBase({ adesoes, plano: "essencial" }), catalogo)).adesao_final_centavos).toBe(0);
  });

  it("R23: adesão negativa é entrada inválida", () => {
    expect(erro(cotar(entradaBase({ adesoes: { essencial: -1 } }), catalogo)).erro).toBe("entrada_invalida");
  });

  it("R25: validade é a data da cotação + 7 dias, virando mês e ano", () => {
    expect(somarDias("2026-12-14", 7)).toBe("2026-12-21");
    expect(somarDias("2026-12-28", 7)).toBe("2027-01-04");
    expect(somarDias("2028-02-25", 7)).toBe("2028-03-03");
    expect(ok(cotar(entradaBase({ data: "2026-12-28" }), catalogo)).valida_ate).toBe("2027-01-04");
  });
});

describe("entrada e datas", () => {
  it("valor FIPE precisa ser inteiro, em centavos, de zero para cima", () => {
    for (const valor of [-1, 100.5, Number.NaN]) {
      expect(erro(cotar(entradaBase({ valor_fipe_centavos: valor }), catalogo)).erro).toBe("entrada_invalida");
    }
  });

  it("data e tipo inválidos", () => {
    expect(erro(cotar(entradaBase({ data: "14/12/2026" }), catalogo)).erro).toBe("entrada_invalida");
    expect(erro(cotar(entradaBase({ data: "2026-02-30" }), catalogo)).erro).toBe("entrada_invalida");
    expect(erro(cotar(entradaBase({ tipo: "barco" as never }), catalogo)).erro).toBe("entrada_invalida");
  });

  it("o dia de hoje é o de São Paulo, não o do servidor", () => {
    expect(hojeEmSaoPaulo(new Date("2026-12-17T01:30:00Z"))).toBe("2026-12-16");
    expect(hojeEmSaoPaulo(new Date("2026-12-17T03:00:00Z"))).toBe("2026-12-17");
  });
});
