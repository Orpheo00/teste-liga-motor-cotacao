import { MARCA } from "@/lib/marca";
import { cx } from "@/lib/formatos";

/** O farol: a torre e o facho de luz. */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0b1f3a" />
      <path d="M17 10.5 29 5.5v10z" fill="#f5a524" opacity="0.55" />
      <path d="M15 10.5 3 5.5v10z" fill="#f5a524" opacity="0.25" />
      <path d="M13.2 13h5.6l1.7 12.5h-9z" fill="#fff" />
      <rect x="12.4" y="8.2" width="7.2" height="4.8" rx="1.2" fill="#f5a524" />
      <path d="M12.6 18.4h6.8l.4 2.8h-7.6z" fill="#0b1f3a" opacity="0.85" />
    </svg>
  );
}

export function Logo({ claro = false, className }: { claro?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <Simbolo className="h-9 w-9 shrink-0 rounded-lg ring-1 ring-white/15" />
      <span className="leading-none">
        <span
          className={cx(
            "block font-display text-lg font-semibold tracking-tight",
            claro ? "text-white" : "text-marinho-900",
          )}
        >
          {MARCA.nome}
        </span>
        <span
          className={cx(
            "mt-0.5 block text-[10px] font-medium tracking-[0.14em] uppercase",
            claro ? "text-ambar-300" : "text-ambar-700",
          )}
        >
          Proteção veicular
        </span>
      </span>
    </span>
  );
}
