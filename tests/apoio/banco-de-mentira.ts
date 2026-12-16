import type { SupabaseClient } from "@supabase/supabase-js";

// Um banco em memória com o mínimo da API que a importação e a leitura do
// catálogo usam. Devolve as linhas na ordem pedida em `order`, como o banco
// faria: é isso que pega erro de ordenação na ida e volta.

type Linha = Record<string, unknown>;
type Resposta = { data: Linha[] | null; error: null };

/** Tabelas em que o banco gera o `id`. */
const COM_ID_GERADO = new Set(["faixas", "lista_marcas"]);

function comparar(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

class Consulta implements PromiseLike<Resposta> {
  private filtros: ((l: Linha) => boolean)[] = [];
  private ordem: string[] = [];
  private janela: [number, number] | null = null;

  constructor(
    private readonly ler: () => Linha[],
    private readonly aoTerminar?: (escolhidas: Linha[]) => void,
  ) {}

  select() {
    return this;
  }
  range(de: number, ate: number) {
    this.janela = [de, ate];
    return this;
  }
  order(coluna: string) {
    this.ordem.push(coluna);
    return this;
  }
  in(coluna: string, valores: unknown[]) {
    this.filtros.push((l) => valores.includes(l[coluna]));
    return this;
  }
  not(coluna: string, operador: string, valor: unknown) {
    if (operador !== "is" || valor !== null) throw new Error("filtro não previsto no banco de mentira");
    this.filtros.push((l) => l[coluna] != null);
    return this;
  }

  private resolver(): Resposta {
    let linhas = this.ler().filter((l) => this.filtros.every((f) => f(l)));
    this.aoTerminar?.(linhas);
    linhas = [...linhas].sort((a, b) => {
      for (const coluna of this.ordem) {
        const c = comparar(a[coluna], b[coluna]);
        if (c) return c;
      }
      return 0;
    });
    if (this.janela) linhas = linhas.slice(this.janela[0], this.janela[1] + 1);
    return { data: linhas.map((l) => ({ ...l })), error: null };
  }

  then<A = Resposta, B = never>(
    deuCerto?: ((valor: Resposta) => A | PromiseLike<A>) | null,
    falhou?: ((motivo: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.resolver())
      .then(deuCerto, falhou);
  }
}

export function criarBancoDeMentira() {
  const tabelas = new Map<string, Linha[]>();
  let proximoId = 1;
  const linhasDe = (nome: string) => {
    if (!tabelas.has(nome)) tabelas.set(nome, []);
    return tabelas.get(nome) as Linha[];
  };

  const db = {
    from(nome: string) {
      const gravar = (linhas: Linha | Linha[]) => {
        const novas = (Array.isArray(linhas) ? linhas : [linhas]).map((l) =>
          COM_ID_GERADO.has(nome) ? { id: proximoId++, ...l } : { ...l },
        );
        // Embaralha a ordem física: quem lê não pode contar com a ordem de gravação
        // a não ser pelo que pediu em `order`.
        linhasDe(nome).unshift(...[...novas].reverse());
        return new Consulta(() => novas);
      };
      return {
        insert: gravar,
        upsert: (linhas: Linha | Linha[]) => {
          const lista = Array.isArray(linhas) ? linhas : [linhas];
          const ids = new Set(lista.map((l) => l.id));
          tabelas.set(
            nome,
            linhasDe(nome).filter((l) => !ids.has(l.id)),
          );
          return gravar(lista);
        },
        delete: () =>
          new Consulta(
            () => linhasDe(nome),
            (apagar) => {
              const fora = new Set(apagar);
              tabelas.set(
                nome,
                linhasDe(nome).filter((l) => !fora.has(l)),
              );
            },
          ),
        select: () => new Consulta(() => linhasDe(nome)),
      };
    },
  };

  return { db: db as unknown as SupabaseClient, tabelas };
}
