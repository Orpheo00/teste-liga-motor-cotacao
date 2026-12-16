import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import type { ReactNode } from "react";
import { MARCA } from "@/lib/marca";
import "./globals.css";

const corpo = Inter({ variable: "--font-corpo", subsets: ["latin"] });
const titulo = Sora({ variable: "--font-titulo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: MARCA.nomeCompleto, template: `%s · ${MARCA.nome}` },
  description: `${MARCA.nomeCompleto} — cotações, propostas e funil de negociações.`,
};

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
};

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${corpo.variable} ${titulo.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
