"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { registrarEnvio } from "@/app/(app)/negociacoes/acoes-cotacao";
import { Botao, classesBotao } from "@/components/ui/basicos";
import { dataBr, linkWhatsApp, numeroCotacao } from "@/lib/formatos";
import { MARCA } from "@/lib/marca";

/** Abrir, copiar o link e mandar a proposta para o WhatsApp do cliente. */
export function AcoesDaProposta({
  cotacaoId,
  token,
  numero,
  cliente,
  celular,
  veiculo,
  validaAte,
  vendedor,
  destaque = false,
}: {
  cotacaoId: string;
  token: string;
  numero: number;
  cliente: string;
  celular: string;
  veiculo: string;
  validaAte: string | null;
  vendedor: string;
  destaque?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const caminho = `/p/${token}`;

  const endereco = () => `${window.location.origin}${caminho}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(endereco());
      setCopiado(true);
      setAviso(null);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setAviso(`Não consegui copiar. O link é: ${endereco()}`);
    }
  }

  function enviar() {
    const primeiroNome = cliente.trim().split(/\s+/)[0];
    const mensagem =
      `Olá, ${primeiroNome}! Aqui é ${vendedor}, da ${MARCA.nomeCompleto}. ` +
      `Segue a proposta nº ${numeroCotacao(numero)} para o seu ${veiculo}:\n${endereco()}` +
      (validaAte ? `\nEla vale até ${dataBr(validaAte)}.` : "");
    const link = linkWhatsApp(celular, mensagem) ?? `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
    window.open(link, "_blank", "noopener,noreferrer");
    // Marca a proposta como enviada e avança a negociação no funil.
    iniciar(async () => {
      const r = await registrarEnvio(cotacaoId);
      setAviso(r.erro ?? "Envio registrado: a negociação foi para Em negociação.");
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Botao variante={destaque ? "destaque" : "primario"} tamanho="sm" onClick={enviar}>
          <MessageCircle className="h-4 w-4" /> Enviar no WhatsApp
        </Botao>
        <Botao variante="secundario" tamanho="sm" onClick={copiar}>
          {copiado ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copiado ? "Link copiado" : "Copiar link"}
        </Botao>
        <a href={caminho} target="_blank" rel="noopener" className={classesBotao("secundario", "sm")}>
          <ExternalLink className="h-4 w-4" /> Abrir proposta
        </a>
      </div>
      {aviso ? <p className="mt-2 text-xs break-all text-slate-600" role="status">{aviso}</p> : null}
    </div>
  );
}
