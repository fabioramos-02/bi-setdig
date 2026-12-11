/**
 * Cliente GA4 server-only — porta TS de data-platform/extract/ga4.py, via
 * REST (GA4 Data API) em vez do SDK gRPC Python, pra não somar dependência
 * pesada só pro Route Handler de "Intervalo de datas" (ADR-010). Mesmo
 * fluxo OAuth2 (refresh token renova sozinho, sem interação humana).
 *
 * NUNCA importar este arquivo de um Client Component — lê GOOGLE_CLIENT_SECRET.
 */
import { emCache } from "./cache.ts";
import type { Cidade, FrequenciaAcesso } from "../data.ts";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_REFRESH_TOKEN = process.env.GOOGLE_REFRESH_TOKEN ?? "";
const GOOGLE_PROPERTY_ID = process.env.GOOGLE_PROPERTY_ID ?? "";

async function accessToken(): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: GOOGLE_REFRESH_TOKEN,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
    }),
  });
  if (!res.ok) throw new Error(`GA4 OAuth refresh falhou -> HTTP ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

type Ga4Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Ga4Response = { rows?: Ga4Row[] };

// O GA4 recusa (HTTP 429) mais de ~10 consultas simultâneas por propriedade:
// no máximo 5 por vez, e nova tentativa se ainda assim vier 429.
const MAX_SIMULTANEAS = 5;
let emAndamento = 0;
const fila: (() => void)[] = [];

async function vez<T>(f: () => Promise<T>): Promise<T> {
  // Quem sai passa a vaga direto para o próximo da fila: assim ninguém entra no meio e o pico fica em 5.
  if (emAndamento >= MAX_SIMULTANEAS) await new Promise<void>((r) => fila.push(r));
  else emAndamento++;
  try {
    return await f();
  } finally {
    const proximo = fila.shift();
    if (proximo) proximo();
    else emAndamento--;
  }
}

/** Chamada crua ao runReport. O token vale 1 h; fica 50 min no cache em memória. */
async function runReportBody(nome: string, body: object): Promise<Ga4Row[]> {
  const token = await emCache("ga4-token", accessToken, 50 * 60 * 1000);
  for (let tentativa = 1; ; tentativa++) {
    const res = await vez(() =>
      fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${GOOGLE_PROPERTY_ID}:runReport`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      }),
    );
    if (res.status === 429 && tentativa < 3) {
      await new Promise((r) => setTimeout(r, 2_000 * tentativa));
      continue;
    }
    if (!res.ok) throw new Error(`GA4 runReport(${nome}) -> HTTP ${res.status}`);
    const data = (await res.json()) as Ga4Response;
    return data.rows ?? [];
  }
}

function runReport(dimension: string, metrics: string[], startDate: string, endDate: string, limit?: number): Promise<Ga4Row[]> {
  return runReportBody(dimension, {
    dimensions: [{ name: dimension }],
    metrics: metrics.map((name) => ({ name })),
    dateRanges: [{ startDate, endDate }],
    ...(limit ? { limit } : {}),
  });
}

const num = (r: Ga4Row, i: number) => Number(r.metricValues?.[i]?.value ?? 0);

export type GA4Overview = { newVsReturning: string; activeUsers: number; sessions: number; screenPageViews: number };

export async function getOverview(inicio: string, fim: string): Promise<GA4Overview[]> {
  const rows = await runReport("newVsReturning", ["activeUsers", "sessions", "screenPageViews"], inicio, fim);
  return rows.map((r) => ({
    newVsReturning: r.dimensionValues?.[0]?.value ?? "",
    activeUsers: Number(r.metricValues?.[0]?.value ?? 0),
    sessions: Number(r.metricValues?.[1]?.value ?? 0),
    screenPageViews: Number(r.metricValues?.[2]?.value ?? 0),
  }));
}

export type Plataforma = { operatingSystem: string; activeUsers: number };

export async function getPlatform(inicio: string, fim: string): Promise<Plataforma[]> {
  const rows = await runReport("operatingSystem", ["activeUsers"], inicio, fim);
  return rows
    .map((r) => ({ operatingSystem: r.dimensionValues?.[0]?.value ?? "", activeUsers: Number(r.metricValues?.[0]?.value ?? 0) }))
    .filter((r) => r.operatingSystem !== "(not set)");
}

const SCREEN_DIM_CANDIDATES = ["unifiedScreenName", "customEvent:unified_screen_name", "screenPageTitle", "screenName", "pageTitle"];
const EXCLUIR_TELA = new Set(["(not set)", "", "(other)"]);

export type Servico = { servico: string; acessos: number };

export async function getServices(inicio: string, fim: string, limit = 100): Promise<Servico[]> {
  let rows: Servico[] = [];
  for (const dim of SCREEN_DIM_CANDIDATES) {
    try {
      const raw = await runReport(dim, ["screenPageViews"], inicio, fim, 100);
      const candidatas = raw.map((r) => ({ servico: r.dimensionValues?.[0]?.value ?? "", acessos: Number(r.metricValues?.[0]?.value ?? 0) }));
      if (candidatas.some((r) => !EXCLUIR_TELA.has(r.servico) && r.acessos > 0)) {
        rows = candidatas;
        break;
      }
    } catch {
      continue;
    }
  }
  return rows
    .filter((r) => !EXCLUIR_TELA.has(r.servico))
    .sort((a, b) => b.acessos - a.acessos)
    .slice(0, limit);
}

const ORDEM_FUNIL = ["first_open", "session_start", "screen_view", "user_engagement"];

export type EventoFunil = { evento: string; usuarios: number };

export async function getFunnel(inicio: string, fim: string): Promise<EventoFunil[]> {
  const rows = await runReport("eventName", ["totalUsers"], inicio, fim, 100);
  const porEvento = new Map<string, number>();
  for (const r of rows) porEvento.set(r.dimensionValues?.[0]?.value ?? "", Number(r.metricValues?.[0]?.value ?? 0));
  return ORDEM_FUNIL.filter((e) => porEvento.has(e)).map((evento) => ({ evento, usuarios: porEvento.get(evento) ?? 0 }));
}

export type HorarioGa4 = { hora: string; sessoes: number };

export async function getVisitTime(inicio: string, fim: string): Promise<HorarioGa4[]> {
  const rows = await runReport("hour", ["sessions"], inicio, fim);
  return rows
    .map((r) => ({ hora: r.dimensionValues?.[0]?.value ?? "", sessoes: Number(r.metricValues?.[0]?.value ?? 0) }))
    .filter((r) => /^\d+$/.test(r.hora))
    .sort((a, b) => Number(a.hora) - Number(b.hora));
}

/** De onde o app foi aberto (cidade do acesso no período, não o endereço do cadastro).
 * "visitas" aqui é usuários ativos — reusa o formato do mapa. */
export async function getCity(inicio: string, fim: string, limit = 200): Promise<Cidade[]> {
  const rows = await runReport("city", ["activeUsers"], inicio, fim, limit);
  return rows
    .map((r) => ({ cidade: (r.dimensionValues?.[0]?.value ?? "").trim(), visitas: num(r, 0) }))
    .filter((r) => r.cidade && r.cidade !== "(not set)" && r.cidade !== "(other)" && r.visitas > 0);
}

const isoDia = (d: Date) => d.toISOString().slice(0, 10);

/** Cadência de retorno ao app: ativos em 1/7/28 dias + retenção D1/D7/D30 dos novos
 * usuários da semana passada — porta de extract/ga4.py e transform/frequencia.py. */
export async function getFrequenciaAcesso(hoje: Date = new Date()): Promise<FrequenciaAcesso> {
  const fimCohort = new Date(hoje);
  fimCohort.setUTCDate(fimCohort.getUTCDate() - 1);
  const inicioCohort = new Date(fimCohort);
  inicioCohort.setUTCDate(inicioCohort.getUTCDate() - 6);

  const [sticky, cohort] = await Promise.all([
    runReportBody("ativos", {
      metrics: ["active1DayUsers", "active7DayUsers", "active28DayUsers", "sessions", "totalUsers"].map((name) => ({ name })),
      dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
    }),
    runReportBody("cohort", {
      dimensions: [{ name: "cohort" }, { name: "cohortNthDay" }],
      metrics: [{ name: "cohortActiveUsers" }],
      cohortSpec: {
        cohorts: [{ name: "semana_passada", dimension: "firstSessionDate", dateRange: { startDate: isoDia(inicioCohort), endDate: isoDia(fimCohort) } }],
        cohortsRange: { granularity: "DAILY", startOffset: 0, endOffset: 30 },
      },
    }),
  ]);
  return calcularCadencia(sticky[0], cohort, `${isoDia(inicioCohort)} a ${isoDia(fimCohort)}`);
}

export function calcularCadencia(sticky: Ga4Row | undefined, cohort: Ga4Row[], semana: string): FrequenciaAcesso {
  const [dau, wau, mau, sessoes, totalUsers] = sticky ? [0, 1, 2, 3, 4].map((i) => num(sticky, i)) : [0, 0, 0, 0, 0];
  const porDia = new Map<number, number>();
  for (const r of cohort) {
    const nth = Number(r.dimensionValues?.[1]?.value);
    if (Number.isInteger(nth)) porDia.set(nth, num(r, 0));
  }
  const tamanho = porDia.get(0) ?? 0;
  const um = (x: number) => Math.round(x * 10) / 10;
  const retencao = (dia: number) => (tamanho ? um((100 * (porDia.get(dia) ?? 0)) / tamanho) : 0);
  // Denominador de sessões/usuário é totalUsers, não o MAU: o MAU inclui quem só
  // disparou evento leve e deixava "intervalo médio > 28 dias" (impossível).
  const sessoesPorUsuario = totalUsers ? Math.round((sessoes / totalUsers) * 100) / 100 : 0;
  return {
    ativosHoje: dau,
    ativosSemana: wau,
    ativosMes: mau,
    totalUsuariosMes: totalUsers,
    sessoesMes: sessoes,
    stickinessPct: mau ? um((100 * dau) / mau) : 0,
    fidelidadeSemanaPct: mau ? um((100 * wau) / mau) : 0,
    sessoesPorUsuario,
    diasEntreAcessos: sessoesPorUsuario > 0 ? um(28 / sessoesPorUsuario) : null,
    cohortSemana: semana,
    cohortTamanho: tamanho,
    retencaoD1Pct: retencao(1),
    retencaoD7Pct: retencao(7),
    retencaoD30Pct: retencao(30),
  };
}
