import type { FocalPoint, Result2026Status } from "@/lib/plano-iospd";

/** Cor do resultado de 2026: não pontuou pede ação, parcial atenção, integral ok. */
export const COR_RESULTADO: Record<Result2026Status, string> = {
  zerado: "var(--ds-color-danger)",
  parcial: "var(--ds-color-warning)",
  cheio: "var(--ds-color-success)",
  sem_item: "var(--ds-color-primary-600)",
};

export const caixa: React.CSSProperties = {
  border: "1px solid var(--ds-color-border)",
  borderRadius: "var(--ds-radius-md)",
  background: "var(--ds-color-background)",
  padding: "var(--ds-spacing-16)",
};

export const textoSecundario: React.CSSProperties = { color: "var(--ds-color-text-secondary)" };

export function Chip({ children, cor }: { children: React.ReactNode; cor?: string }) {
  return (
    <span
      className="bi-caption inline-block rounded px-2 py-0.5"
      style={{ border: `1px solid ${cor ?? "var(--ds-color-border)"}`, color: cor ?? "var(--ds-color-text-secondary)" }}
    >
      {children}
    </span>
  );
}

export function nomeFocal(f: FocalPoint): string {
  return f.status === "a_confirmar" ? `${f.unit} (a confirmar)` : f.name;
}

export function Contato({ f }: { f: FocalPoint }) {
  return (
    <>
      {f.email && (
        <a href={`mailto:${f.email}`} className="block bi-body-small hover:underline break-all" style={{ color: "var(--ds-color-primary-600)" }}>
          {f.email}
        </a>
      )}
      {f.phone && <span className="block bi-body-small" style={textoSecundario}>{f.phone}</span>}
      {f.status === "a_confirmar" && <span className="block bi-caption" style={{ color: "var(--ds-color-warning)" }}>Contato a confirmar</span>}
    </>
  );
}
