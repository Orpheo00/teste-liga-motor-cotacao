import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Portaria do app: renova a sessão e manda para o login quem não está logado.
// Públicos: o login e a proposta (/p/token). A autorização de verdade é conferida
// de novo em cada página e ação, e no RLS do banco.
const PUBLICOS = [/^\/login(\/|$)/, /^\/p\//];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;
  const publico = PUBLICOS.some((r) => r.test(pathname));

  if (!url || !chave) {
    // Sem Supabase configurado ninguém entra em área logada.
    if (publico) return NextResponse.next({ request });
    return NextResponse.redirect(new URL("/login", request.url));
  }

  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getUser();

  if (!data.user && !publico) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("voltar", pathname);
    const redirecionar = NextResponse.redirect(login);
    for (const c of resposta.cookies.getAll()) redirecionar.cookies.set(c);
    return redirecionar;
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
