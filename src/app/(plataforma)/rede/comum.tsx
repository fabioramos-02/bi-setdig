import Link from "next/link";
import type { EstadoMarco, PontoFocal } from "@/lib/rede";

export const textoSecundario: React.CSSProperties = { color: "var(--ds-color-text-secondary)" };
export const caixa: React.CSSProperties = {
  border: "1px solid var(--ds-color-border)",
  borderRadius: "var(--ds-radius-md)",
  background: "var(--ds-color-background)",
  padding: "var(--ds-spacing-16)",
};

/** Cor e texto de cada estado de marco. A cor reforça; o texto vai sempre junto (leitor de tela e impressão). */
export const ESTADO: Record<EstadoMarco, { cor: string; rotulo: string }> = {
  feito: { cor: "var(--ds-color-success)", rotulo: "Feito" },
  andamento: { cor: "var(--ds-color-warning)", rotulo: "Em andamento" },
  falta: { cor: "var(--ds-color-danger)", rotulo: "Falta" },
  sem_info: { cor: "var(--ds-color-text-muted)", rotulo: "Sem informação" },
};

/** Selo de texto curto: "Sim", "Não", "Em andamento"… com bolinha colorida. */
export function Selo({ estado, children }: { estado: EstadoMarco; children?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 bi-body-small whitespace-nowrap">
      <span aria-hidden className="inline-block rounded-full" style={{ width: 8, height: 8, background: ESTADO[estado].cor }} />
      {children ?? ESTADO[estado].rotulo}
    </span>
  );
}

export function LinkOrgao({ sigla, rotulo }: { sigla: string; rotulo?: string }) {
  return (
    <Link href={`/rede/${sigla.toLowerCase()}`} className="font-semibold hover:underline" style={{ color: "var(--ds-color-primary-600)" }}>
      {rotulo ?? sigla}
    </Link>
  );
}

export function Email({ p }: { p: PontoFocal }) {
  if (!p.email) return null;
  return (
    <a href={`mailto:${p.email}`} className="block bi-body-small hover:underline break-all" style={{ color: "var(--ds-color-primary-600)" }}>
      {p.email}
    </a>
  );
}

export function dataBR(iso: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return d ? `${d}/${m}/${a}` : iso;
}

export function SemDados({ texto }: { texto: string }) {
  return <p style={caixa} className="bi-body">{texto}</p>;
}
