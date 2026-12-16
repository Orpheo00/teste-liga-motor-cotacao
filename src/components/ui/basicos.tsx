import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/formatos";

// Peças de interface usadas em todas as telas, para o visual ficar consistente.

type Variante = "primario" | "secundario" | "fantasma" | "perigo" | "destaque";
type Tamanho = "sm" | "md" | "lg";

const BASE_BOTAO =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors " +
  "disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-marca-900 text-sobre-marca hover:bg-marca-800",
  destaque: "bg-destaque-500 text-tinta hover:bg-destaque-600",
  secundario: "border border-neutro-300 bg-superficie text-marca-900 hover:bg-neutro-100",
  fantasma: "text-marca-700 hover:bg-neutro-100",
  perigo: "border border-red-200 bg-superficie text-red-700 hover:bg-red-50",
};

const TAMANHOS: Record<Tamanho, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export const classesBotao = (variante: Variante = "primario", tamanho: Tamanho = "md", extra?: string) =>
  cx(BASE_BOTAO, VARIANTES[variante], TAMANHOS[tamanho], extra);

export function Botao({
  variante = "primario",
  tamanho = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variante?: Variante; tamanho?: Tamanho }) {
  return <button type={type} className={classesBotao(variante, tamanho, className)} {...props} />;
}

export function LinkBotao({
  variante = "primario",
  tamanho = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante; tamanho?: Tamanho }) {
  return <Link className={classesBotao(variante, tamanho, className)} {...props} />;
}

export const CLASSES_ENTRADA =
  "block h-10 w-full rounded-lg border border-neutro-300 bg-superficie px-3 text-sm text-marca-950 " +
  "placeholder:text-slate-400 disabled:bg-neutro-100 disabled:text-slate-500";

export function Entrada({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(CLASSES_ENTRADA, className)} {...props} />;
}

export function Selecao({ className, ...props }: ComponentProps<"select">) {
  return <select className={cx(CLASSES_ENTRADA, "pr-8", className)} {...props} />;
}

export function AreaDeTexto({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(CLASSES_ENTRADA, "h-auto min-h-20 py-2", className)} {...props} />;
}

export function Campo({
  rotulo,
  dica,
  className,
  children,
}: {
  rotulo: string;
  dica?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-marca-900">{rotulo}</span>
      {children}
      {dica ? <span className="mt-1 block text-xs text-slate-500">{dica}</span> : null}
    </label>
  );
}

export function Cartao({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cx("rounded-xl border border-neutro-200 bg-superficie shadow-sm", className)} {...props} />
  );
}

type Tom = "neutro" | "azul" | "ambar" | "verde" | "vermelho";
const TONS: Record<Tom, string> = {
  neutro: "bg-neutro-100 text-slate-700",
  azul: "bg-marca-100 text-marca-800",
  ambar: "bg-amber-100 text-amber-700",
  verde: "bg-emerald-100 text-emerald-800",
  vermelho: "bg-red-100 text-red-800",
};

export function Selo({ tom = "neutro", className, ...props }: ComponentProps<"span"> & { tom?: Tom }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TONS[tom],
        className,
      )}
      {...props}
    />
  );
}

export function Aviso({
  tipo = "info",
  className,
  children,
}: {
  tipo?: "info" | "erro" | "ok" | "atencao";
  className?: string;
  children: ReactNode;
}) {
  const cores = {
    info: "border-marca-200 bg-marca-50 text-marca-900",
    erro: "border-red-200 bg-red-50 text-red-800",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-800",
    atencao: "border-amber-200 bg-amber-50 text-amber-700",
  }[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={cx("rounded-lg border px-3 py-2 text-sm", cores, className)}>
      {children}
    </div>
  );
}

export function CabecalhoDaPagina({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-marca-900">{titulo}</h1>
        {descricao ? <p className="mt-1 text-sm text-slate-600">{descricao}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-neutro-300 bg-superficie/60 px-6 py-10 text-center">
      <p className="font-medium text-marca-900">{titulo}</p>
      {children ? <div className="mt-2 text-sm text-slate-600">{children}</div> : null}
    </div>
  );
}
