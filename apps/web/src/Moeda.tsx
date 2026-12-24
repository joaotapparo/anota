import { useEffect, useState, type ComponentProps } from "react";
import { centavosDigitados, numero } from "./dinheiroVista";

export const formatar = (v: number): string => `${v < 0 ? "-" : ""}${numero(v)}`;

export function EntradaMoeda({ rotulo, ...resto }: { rotulo: string } & Omit<ComponentProps<"input">, "onFocus" | "onSelect" | "aria-label">) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      {...resto}
      aria-label={rotulo}
      onFocus={(e) => e.currentTarget.select()}
      onSelect={(e) => {
        const campo = e.currentTarget;
        const fim = campo.value.length;
        if (campo.selectionStart === campo.selectionEnd && campo.selectionEnd !== fim) campo.setSelectionRange(fim, fim);
      }}
    />
  );
}

export function CampoMoeda({ rotulo, valor, aoConfirmar }: { rotulo: string; valor: number; aoConfirmar: (centavos: number) => void }) {
  const [rascunho, setRascunho] = useState(valor);
  useEffect(() => setRascunho(valor), [valor]);
  return (
    <EntradaMoeda
      rotulo={rotulo}
      value={formatar(rascunho)}
      style={{ width: `${formatar(rascunho).length + 1.6}ch` }}
      onChange={(e) => setRascunho(centavosDigitados(e.target.value) ?? 0)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={() => {
        aoConfirmar(rascunho);
        setRascunho(valor);
      }}
    />
  );
}
