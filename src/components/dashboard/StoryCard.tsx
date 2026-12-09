/**
 * Storytelling — réplica do padrão bench-carta/src/ui/sections.py::story():
 * frase-âncora + caption + "Como ler". Componente de apresentação puro, sem
 * cálculo (isso fica em lib/insights.ts).
 */
export function StoryCard({
  anchor,
  caption,
  children,
  comoLer,
  snapshot = false,
  comoLerRecolhido = false,
}: {
  anchor: React.ReactNode;
  caption?: string;
  children?: React.ReactNode;
  comoLer: string;
  /** Marca visual pra dados estáticos (snapshot) — fundo tint + borda tracejada,
   *  reforça a semântica do SnapshotBadge. */
  snapshot?: boolean;
  /** "Como ler" fechado em acordeão (padrão do ComoLerEscala do Censo); na impressão sai aberto. */
  comoLerRecolhido?: boolean;
}) {
  const background = snapshot
    ? "var(--ds-color-warning-50, #fff8e1)"
    : "var(--ds-color-background)";
  const border = snapshot
    ? "1px dashed var(--ds-color-warning, #d97706)"
    : "1px solid var(--ds-color-border)";
  return (
    <div
      style={{
        border,
        borderRadius: "var(--ds-radius-md)",
        padding: "var(--ds-spacing-20)",
        background,
      }}
      className="break-inside-avoid"
    >
      <p style={{ color: "var(--ds-color-text-primary)" }} className="bi-headline bi-narrative">
        {anchor}
      </p>
      {caption && (
        <p style={{ color: "var(--ds-color-text-secondary)" }} className="bi-body bi-narrative mt-2">
          {caption}
        </p>
      )}
      {children && <div className="mt-4">{children}</div>}
      {comoLerRecolhido ? (
        <details
          className="mt-4 print-expandir break-inside-avoid"
          style={{ border: "1px solid var(--ds-color-border)", borderRadius: "var(--ds-radius-md)", background: "var(--ds-color-background)" }}
        >
          <summary className="cursor-pointer select-none px-4 py-3 text-base font-bold" style={{ color: "var(--ds-color-primary-600)" }}>
            Como ler
          </summary>
          <p className="border-t px-4 py-3 bi-body-small bi-narrative" style={{ borderColor: "var(--ds-color-border)", color: "var(--ds-color-text-secondary)" }}>
            {comoLer}
          </p>
        </details>
      ) : (
        <div
          style={{ background: "var(--ds-color-background-muted)", borderRadius: "var(--ds-radius-sm)", padding: "var(--ds-spacing-12)" }}
          className="mt-4 bi-body-small bi-narrative"
        >
          <strong>Como ler:</strong> {comoLer}
        </div>
      )}
    </div>
  );
}
