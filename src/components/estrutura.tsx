"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Building2,
  ClipboardCheck,
  FileText,
  Home,
  KanbanSquare,
  LogOut,
  MapPinned,
  Menu,
  PackagePlus,
  PlusCircle,
  ShieldCheck,
  Table2,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { cx } from "@/lib/formatos";
import { BotaoDeTema } from "./botao-de-tema";
import { Logo } from "./logo";

interface Item {
  href: string;
  rotulo: string;
  icone: LucideIcon;
  /** Marca ativo só no caminho exato (para não acender junto com um filho). */
  exato?: boolean;
}

const GRUPOS: { titulo?: string; soAdmin?: boolean; itens: Item[] }[] = [
  { itens: [{ href: "/", rotulo: "Início", icone: Home, exato: true }] },
  {
    titulo: "Negociações",
    itens: [
      { href: "/negociacoes", rotulo: "Funil", icone: KanbanSquare, exato: true },
      { href: "/negociacoes/nova", rotulo: "Nova negociação", icone: PlusCircle },
    ],
  },
  {
    titulo: "Cotações",
    itens: [{ href: "/cotacoes", rotulo: "Histórico e propostas", icone: FileText }],
  },
  {
    titulo: "Configuração",
    soAdmin: true,
    itens: [
      { href: "/configuracao/regionais", rotulo: "Regionais", icone: MapPinned },
      { href: "/configuracao/bases", rotulo: "Bases", icone: Building2 },
      { href: "/configuracao/servicos", rotulo: "Serviços", icone: Wrench },
      { href: "/configuracao/adicionais", rotulo: "Adicionais", icone: PackagePlus },
      { href: "/configuracao/planos", rotulo: "Planos", icone: ShieldCheck },
      { href: "/configuracao/tabelas", rotulo: "Tabelas de preços", icone: Table2 },
      { href: "/configuracao/usuarios", rotulo: "Usuários", icone: Users },
      { href: "/configuracao/conferencia", rotulo: "Conferência", icone: ClipboardCheck },
    ],
  },
];

function Navegacao({ admin, aoNavegar }: { admin: boolean; aoNavegar?: () => void }) {
  const caminho = usePathname();
  const ativo = (item: Item) =>
    item.exato
      ? caminho === item.href || (item.href === "/negociacoes" && /^\/negociacoes\/(?!nova)/.test(caminho))
      : caminho === item.href || caminho.startsWith(`${item.href}/`);

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu principal">
      {GRUPOS.filter((g) => !g.soAdmin || admin).map((grupo, i) => (
        <div key={grupo.titulo ?? i}>
          {grupo.titulo ? (
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.12em] text-cola-300 uppercase">
              {grupo.titulo}
            </p>
          ) : null}
          <ul className="space-y-0.5">
            {grupo.itens.map((item) => {
              const Icone = item.icone;
              const aceso = ativo(item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={aoNavegar}
                    aria-current={aceso ? "page" : undefined}
                    className={cx(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      aceso
                        ? "bg-white/10 font-medium text-white ring-1 ring-white/10"
                        : "text-cola-100 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icone className={cx("h-4 w-4 shrink-0", aceso ? "text-cereja-400" : "text-cola-300")} />
                    {item.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Estrutura({
  usuario,
  sair,
  children,
}: {
  usuario: { nome: string; papel: string; base: string | null; admin: boolean };
  sair: () => Promise<void>;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);

  const rodape = (
    <div className="border-t border-white/10 p-3">
      <div className="px-3 pb-2">
        <p className="truncate text-sm font-medium text-white">{usuario.nome}</p>
        <p className="truncate text-xs text-cola-300">
          {usuario.papel}
          {usuario.base ? ` · ${usuario.base}` : ""}
        </p>
      </div>
      <BotaoDeTema estilo="menu" />
      <form action={sair}>
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-cola-100 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4 text-cola-300" />
          Sair
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Menu fixo no computador */}
      <aside className="nao-imprimir fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-white/5 bg-casco lg:flex">
        <div className="px-5 pt-5 pb-2">
          <Link href="/" aria-label="Início">
            <Logo claro />
          </Link>
        </div>
        <Navegacao admin={usuario.admin} />
        {rodape}
      </aside>

      {/* Barra do celular */}
      <header className="nao-imprimir sticky top-0 z-30 flex h-14 items-center justify-between bg-casco px-4 lg:hidden">
        <Link href="/" aria-label="Início">
          <Logo claro />
        </Link>
        <div className="flex items-center gap-1">
          <BotaoDeTema estilo="sobreEscuro" />
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-label="Abrir menu"
            className="rounded-lg p-2 text-white hover:bg-white/10"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {aberto ? (
        <div className="nao-imprimir fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-cola-950/60"
            onClick={() => setAberto(false)}
          />
          <aside className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-casco shadow-xl">
            <div className="flex items-center justify-between px-5 pt-4 pb-1">
              <Logo claro />
              <button
                type="button"
                onClick={() => setAberto(false)}
                aria-label="Fechar menu"
                className="rounded-lg p-2 text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Navegacao admin={usuario.admin} aoNavegar={() => setAberto(false)} />
            {rodape}
          </aside>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
