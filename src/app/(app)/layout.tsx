import type { ReactNode } from "react";
import { Estrutura } from "@/components/estrutura";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { sair } from "../login/acoes";

// Tudo aqui dentro é de quem está logado. Sem sessão, vai para o login.
export default async function LayoutDoApp({ children }: { children: ReactNode }) {
  const sessao = await exigirSessao();
  const db = await criarClienteServidor();
  const { data: base } = sessao.perfil.base_id
    ? await db.from("bases").select("nome").eq("id", sessao.perfil.base_id).maybeSingle()
    : { data: null };

  return (
    <Estrutura
      sair={sair}
      usuario={{
        nome: sessao.perfil.nome,
        papel: sessao.admin ? "Administrador" : "Vendedor",
        base: base?.nome ?? null,
        admin: sessao.admin,
      }}
    >
      {children}
    </Estrutura>
  );
}
