import { redirect } from "next/navigation";

// A Configuração não tem página própria: abre no primeiro cadastro.
export default function Configuracao() {
  redirect("/configuracao/regionais");
}
