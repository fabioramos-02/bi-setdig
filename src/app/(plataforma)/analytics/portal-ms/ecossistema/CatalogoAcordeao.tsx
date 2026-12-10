"use client";

import { forwardRef } from "react";

const textoSecundario = { color: "var(--ds-color-text-secondary)" } as const;

/** Catálogo fechado por padrão: o resumo mostra a pergunta, o total e uma linha
 *  de contexto; a lista só aparece quando a pessoa abre. No relatório exportado
 *  sai aberto (`print-expandir`). Mesmo estilo das faixas do painel Rede. */
export const CatalogoAcordeao = forwardRef<
  HTMLDetailsElement,
  {
    id: string;
    titulo: string;
    total: number;
    resumo: string;
    atualizadoEm: string | null;
    nota?: string;
    children: React.ReactNode;
  }
>(function CatalogoAcordeao({ id, titulo, total, resumo, atualizadoEm, nota, children }, ref) {
  return (
    <details
      ref={ref}
      id={id}
      className="faixa-rede print-expandir break-inside-avoid"
      style={{
        border: "1px solid var(--ds-color-border)",
        borderLeft: "4px solid var(--ds-color-primary-600)",
        borderRadius: "var(--ds-radius-md)",
        background: "var(--ds-color-background)",
        scrollMarginTop: "var(--ds-spacing-24)",
      }}
    >
      <summary className="flex cursor-pointer select-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 list-none">
        <span className="text-base font-bold" style={{ color: "var(--ds-color-text-primary)" }}>
          {titulo}
        </span>
        <span
          className="rounded-full px-2 text-sm font-bold tabular-nums"
          style={{ background: "var(--ds-color-background-muted)", color: "var(--ds-color-primary-600)" }}
        >
          {total.toLocaleString("pt-BR")}
        </span>
        <span className="bi-caption hidden sm:inline" style={textoSecundario}>
          {resumo}
        </span>
        <span aria-hidden className="material-icons faixa-rede__seta ml-auto" style={{ color: "var(--ds-color-primary-600)" }}>
          expand_more
        </span>
      </summary>
      <div className="px-4 pb-4 min-w-0">
        <p className="bi-caption mb-3 sm:hidden" style={textoSecundario}>
          {resumo}
        </p>
        {children}
        {(nota || atualizadoEm) && (
          <p className="bi-caption mt-3" style={textoSecundario}>
            {[nota, atualizadoEm ? `Lista atualizada em ${atualizadoEm}.` : null].filter(Boolean).join(" ")}
          </p>
        )}
      </div>
    </details>
  );
});
