"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

export function BotaoCopiar({
  valor,
  mostrar = false,
}: {
  valor: string;
  mostrar?: boolean;
}) {
  const [status, avisar] = useState("");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      avisar("Copiado! Guarde em local privado.");
    } catch {
      avisar("Cópia bloqueada. Selecione o código e copie manualmente.");
    }
  }
  const controle = (
    <div className="flex flex-col items-center gap-2 max-w-56">
      {!mostrar && (
        <span className="font-mono break-all select-all text-base">
          {valor}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copiar}
        className="bg-creme text-verde border-verde/40 hover:bg-areia"
      >
        <Copy aria-hidden />
        Copiar código
      </Button>
      <span role="status" className="text-sm">
        {status}
      </span>
    </div>
  );
  return mostrar ? (
    controle
  ) : (
    <details className="text-sm print:hidden" onToggle={() => avisar("")}>
      <summary className="cursor-pointer py-2 underline">
        Meu código de acesso
      </summary>
      {controle}
    </details>
  );
}
