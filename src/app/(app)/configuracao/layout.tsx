import type { ReactNode } from "react";
import { exigirAdmin } from "@/lib/auth";

// Configuração é do administrador. Vendedor que tentar abrir volta para o início;
// e mesmo que chegasse aqui, o banco (RLS) recusa a gravação.
export default async function LayoutDaConfiguracao({ children }: { children: ReactNode }) {
  await exigirAdmin();
  return <>{children}</>;
}
