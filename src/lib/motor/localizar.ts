import { normalizar } from "./normalizar";
import type {
  Base,
  Catalogo,
  Categoria,
  CodigoErro,
  EntradaCotacao,
  MarcaLista,
  Regional,
  Tabela,
} from "./tipos";

export type Falha = { erro: CodigoErro; mensagem: string };

const falha = (erro: CodigoErro, mensagem: string): { ok: false; falha: Falha } => ({
  ok: false,
  falha: { erro, mensagem },
});

/**
 * R1 a R3 — a regional sai do estado de circulação; sem estado, só se a base
 * trabalha com uma regional só; e a base precisa atender a regional.
 */
export function localizarRegional(
  catalogo: Catalogo,
  entrada: Pick<EntradaCotacao, "base" | "uf">,
): { ok: true; base: Base; regional: Regional } | { ok: false; falha: Falha } {
  const base = catalogo.bases.find((b) => b.id === entrada.base);
  if (!base) return falha("base_inexistente", "Base não encontrada.");

  const uf = (entrada.uf ?? "").trim().toUpperCase();
  let regional: Regional | undefined;

  if (uf) {
    regional = catalogo.regionais.find((r) => r.ufs.some((u) => u.toUpperCase() === uf));
    if (!regional) {
      return falha("uf_sem_regional", `O estado ${uf} não pertence a nenhuma regional.`);
    }
  } else {
    if (base.regionais.length !== 1) {
      return falha("uf_obrigatoria", "Escolha o estado de circulação");
    }
    regional = catalogo.regionais.find((r) => r.id === base.regionais[0]);
    if (!regional) return falha("uf_obrigatoria", "Escolha o estado de circulação");
  }

  if (!base.regionais.includes(regional.id)) {
    return falha(
      "regional_fora_da_base",
      `A base ${base.nome} não atende a regional ${regional.nome}.`,
    );
  }
  return { ok: true, base, regional };
}

/**
 * R4 — vale a tabela da regional em que vigente_de ≤ data ≤ vigente_ate (as duas
 * pontas valem; sem vigente_ate = sem fim). Se mais de uma servir, a de
 * vigente_de mais recente. Datas AAAA-MM-DD comparam certo como texto.
 */
export function localizarTabela(
  catalogo: Catalogo,
  regional: Regional,
  data: string,
): Tabela | null {
  const vigentes = catalogo.tabelas.filter(
    (t) =>
      t.regional === regional.id &&
      t.vigente_de <= data &&
      (!t.vigente_ate || data <= t.vigente_ate),
  );
  if (vigentes.length === 0) return null;
  return vigentes.reduce((melhor, t) => (t.vigente_de > melhor.vigente_de ? t : melhor));
}

export type CategoriaEncontrada =
  | { achou: true; categoria: Categoria; marca: MarcaLista | null }
  | { achou: false };

/**
 * R5 a R8 — em que categoria o veículo cai, pela lista de veículos da tabela.
 *  1. versão igual ao modelo vence qualquer família;
 *  2. senão, a família pela qual o modelo começa (a mais longa);
 *  3. empate entre categorias: a de menor `desempate`.
 * Caminhão vai direto para a categoria dele, sem consultar lista.
 */
export function localizarCategoria(
  catalogo: Catalogo,
  tabela: Tabela,
  entrada: Pick<EntradaCotacao, "tipo" | "marca" | "modelo">,
): CategoriaEncontrada {
  const candidatas = catalogo.categorias
    .filter((c) => c.tipo_veiculo === entrada.tipo)
    .sort((a, b) => a.desempate - b.desempate);

  if (entrada.tipo === "caminhao") {
    const categoria = candidatas.find((c) => c.id === "caminhao") ?? candidatas[0];
    return categoria ? { achou: true, categoria, marca: null } : { achou: false };
  }

  const lista = catalogo.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};
  const marca = normalizar(entrada.marca);
  const modelo = normalizar(entrada.modelo);
  if (!marca || !modelo) return { achou: false };

  let porVersao: { categoria: Categoria; marca: MarcaLista } | null = null;
  let porFamilia: { categoria: Categoria; marca: MarcaLista; tamanho: number } | null = null;

  // As candidatas já estão em ordem de desempate: em caso de empate fica a primeira.
  for (const categoria of candidatas) {
    for (const item of lista[categoria.id] ?? []) {
      if (normalizar(item.marca) !== marca) continue;

      if (!porVersao && item.versoes.some((v) => normalizar(v) === modelo)) {
        porVersao = { categoria, marca: item };
      }

      for (const familia of item.familias) {
        const f = normalizar(familia);
        if (!f || !modelo.startsWith(f)) continue;
        if (!porFamilia || f.length > porFamilia.tamanho) {
          porFamilia = { categoria, marca: item, tamanho: f.length };
        }
      }
    }
  }

  const escolhida = porVersao ?? porFamilia;
  return escolhida
    ? { achou: true, categoria: escolhida.categoria, marca: escolhida.marca }
    : { achou: false };
}
