import { NextResponse, type NextRequest } from "next/server";
import { obterSessao } from "@/lib/auth";
import { FipeIndisponivel, anosFipe, marcasFipe, modelosFipe, veiculoFipe } from "@/lib/fipe/cliente";
import { TIPOS_VEICULO, type TipoVeiculo } from "@/lib/motor/tipos";

/**
 * Consulta a FIPE pelo servidor (com cache), só para quem está logado.
 *   ?tipo=carro                       -> marcas
 *   ?tipo=carro&marca=26              -> modelos
 *   ?tipo=carro&marca=26&modelo=9589  -> anos
 *   ...&ano=2018-1                    -> veículo com o valor
 */
export async function GET(request: NextRequest) {
  if (!(await obterSessao())) {
    return NextResponse.json({ erro: "Faça login para consultar a FIPE." }, { status: 401 });
  }

  const p = request.nextUrl.searchParams;
  const tipo = p.get("tipo") as TipoVeiculo;
  const marca = p.get("marca");
  const modelo = p.get("modelo");
  const ano = p.get("ano");
  if (!TIPOS_VEICULO.includes(tipo)) {
    return NextResponse.json({ erro: "Tipo de veículo inválido." }, { status: 400 });
  }

  try {
    if (marca && modelo && ano) return NextResponse.json({ veiculo: await veiculoFipe(tipo, marca, modelo, ano) });
    if (marca && modelo) return NextResponse.json({ opcoes: await anosFipe(tipo, marca, modelo) });
    if (marca) return NextResponse.json({ opcoes: await modelosFipe(tipo, marca) });
    return NextResponse.json({ opcoes: await marcasFipe(tipo) });
  } catch (e) {
    const mensagem = e instanceof FipeIndisponivel ? e.message : "A tabela FIPE não respondeu.";
    return NextResponse.json(
      { erro: `${mensagem} Preencha os dados do veículo à mão.` },
      { status: 503 },
    );
  }
}
