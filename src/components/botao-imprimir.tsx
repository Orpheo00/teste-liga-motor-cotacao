"use client";

import { Printer } from "lucide-react";

export function BotaoImprimir({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      <Printer className="h-4 w-4" /> Imprimir ou salvar em PDF
    </button>
  );
}
