/**
 * ABEPTIC (Plano de Ações IOSPD 2027) — tipos do dataset plano-iospd/v1 e a lógica dos
 * filtros da carteira. Veio do site separado plano-iospd-2027-ms (repo
 * estimativa-abep, descontinuado em 12/2026): a carteira agora é mantida aqui.
 */
export type ActionOrigin = "zerado_2026" | "parcial_2026" | "novo_2027" | "regra_ajustada_2027";
export type ContactStatus = "verificado" | "a_confirmar";
export type Result2026Status = "cheio" | "parcial" | "zerado" | "sem_item";

export type FocalPoint = { id: string; name: string; unit: string; role: string; email?: string; phone?: string; status: ContactStatus };
export type Result2026 = { status: Result2026Status; points?: number; maximum?: number };
export type Evidence2027 = { question: string; qualifiers: string[]; change: string };

export type OperationalAction = {
  id: string;
  indicator2027: string;
  previous2026?: string;
  title: string;
  front: string;
  origin: ActionOrigin;
  weight2027: number;
  owner: string;
  focalPointId?: string;
  action: string;
  deliverable: string;
  dependencies: string[];
  source: string;
  result2026: Result2026;
  evidence2027: Evidence2027;
};

export type OperationalPlan = {
  updatedAt?: string;
  generatedAt: string;
  official2026: { score: number; maximum: number; rank: number; participants: number; seal: string; full: number; partial: number; zero: number };
  proposal2027: { indicators: number; maintained: number; adjusted: number; excluded: number; new: number };
  fronts: { id: string; name: string; description: string }[];
  focalPoints: FocalPoint[];
  actions: OperationalAction[];
};

export const ROTULO_RESULTADO: Record<Result2026Status, string> = {
  cheio: "Pontuou integral",
  parcial: "Pontuação parcial",
  zerado: "Não pontuou",
  sem_item: "Novo em 2027",
};
export const ORDEM_RESULTADO: Result2026Status[] = ["zerado", "parcial", "cheio", "sem_item"];

const REUNIAO_18_11 = /reunião de 18\/11\/2026/i;

export const numero = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const normalizar = (v: string) => v.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function textoPontuacao(r: Result2026): string {
  if (r.status === "sem_item" || r.points === undefined || r.maximum === undefined) return "não existia em 2026";
  return `${numero(r.points)} de ${numero(r.maximum)}`;
}

/** Filtros da carteira; "" = todos. */
export type FiltrosPlano = { resultado: string; focal: string; frente: string; busca: string };
export const FILTROS_VAZIOS: FiltrosPlano = { resultado: "", focal: "", frente: "", busca: "" };

/** A ação passa nos filtros? `ignorar` deixa um filtro de fora (para contar as opções dele). */
export function passaFiltros(a: OperationalAction, f: FiltrosPlano, ignorar?: keyof FiltrosPlano): boolean {
  const texto = normalizar(
    `${a.indicator2027} ${a.previous2026 ?? ""} ${a.title} ${a.owner} ${a.action} ${a.deliverable} ${a.evidence2027.question} ${a.evidence2027.qualifiers.join(" ")}`,
  );
  return (
    (ignorar === "resultado" || !f.resultado || a.result2026.status === f.resultado) &&
    (ignorar === "focal" || !f.focal || (a.focalPointId ?? "sem_ponto_focal") === f.focal) &&
    (ignorar === "frente" || !f.frente || a.front === f.frente) &&
    (ignorar === "busca" || texto.includes(normalizar(f.busca.trim())))
  );
}

export const porIndicador = (a: OperationalAction, b: OperationalAction) =>
  a.indicator2027.localeCompare(b.indicator2027, "pt-BR", { numeric: true });

export function filtrarAcoes(acoes: OperationalAction[], f: FiltrosPlano): OperationalAction[] {
  return acoes.filter((a) => passaFiltros(a, f)).sort(porIndicador);
}

/** Ações combinadas na reunião de alinhamento de 18/11/2026. */
export function acoesDaReuniao(acoes: OperationalAction[]): OperationalAction[] {
  return acoes.filter((a) => REUNIAO_18_11.test(a.source));
}
