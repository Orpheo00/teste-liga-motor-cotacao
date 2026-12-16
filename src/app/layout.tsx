import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { MARCA } from "@/lib/marca";
import { COOKIE_DO_TEMA, TEMA_PADRAO, temaValido } from "@/lib/tema";
import "./globals.css";

const corpo = Inter({ variable: "--font-corpo", subsets: ["latin"] });
const titulo = Sora({ variable: "--font-titulo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: MARCA.nomeCompleto, template: `%s · ${MARCA.nome}` },
  description: `${MARCA.nomeCompleto} — cotações, propostas e funil de negociações.`,
};

export const viewport: Viewport = {
  themeColor: "#1e1715",
  width: "device-width",
  initialScale: 1,
};

export default async function LayoutRaiz({ children }: { children: ReactNode }) {
  // O modo claro/escuro vem do cookie, para a página já chegar na cor certa.
  const escolhido = (await cookies()).get(COOKIE_DO_TEMA)?.value;
  const tema = temaValido(escolhido) ? escolhido : TEMA_PADRAO;

  return (
    <html lang="pt-BR" data-tema={tema} className={`${corpo.variable} ${titulo.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
