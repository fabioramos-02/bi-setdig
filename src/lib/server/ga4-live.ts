/**
 * Dados do app MS Digital (GA4) buscados ao vivo pelas páginas — nada é gravado
 * em disco. Cada consulta fica 15 min no cache em memória (cache.ts).
 */
import * as ga4 from "./ga4-client.ts";
import { emCache } from "./cache.ts";
import type { PeriodoFixo } from "../data.ts";

/** Os 4 períodos fixos do filtro no GA4: janelas que terminam hoje. */
const JANELAS: Record<PeriodoFixo, [string, string]> = {
  dia: ["today", "today"],
  semana: ["7daysAgo", "today"],
  mes: ["30daysAgo", "today"],
  ano: ["365daysAgo", "today"],
};

/** Tudo o que a página do MS Digital mostra do GA4 para um período. */
export function relatorioMsDigital(inicio: string, fim: string) {
  return emCache(`ga4:${inicio}:${fim}`, async () => {
    const [visaoGeral, plataforma, servicos, funil, horarios, geografia] = await Promise.all([
      ga4.getOverview(inicio, fim),
      ga4.getPlatform(inicio, fim),
      ga4.getServices(inicio, fim, 100),
      ga4.getFunnel(inicio, fim),
      ga4.getVisitTime(inicio, fim),
      ga4.getCity(inicio, fim),
    ]);
    return { visaoGeral, plataforma, servicos, funil, horarios, geografia };
  });
}

export type RelatorioMsDigital = Awaited<ReturnType<typeof relatorioMsDigital>>;

/** Relatório dos 4 períodos fixos, em paralelo. */
export async function msDigitalPorPeriodo(): Promise<Record<PeriodoFixo, RelatorioMsDigital>> {
  const chaves = Object.keys(JANELAS) as PeriodoFixo[];
  const valores = await Promise.all(chaves.map((k) => relatorioMsDigital(...JANELAS[k])));
  return Object.fromEntries(chaves.map((k, i) => [k, valores[i]])) as Record<PeriodoFixo, RelatorioMsDigital>;
}

export function frequenciaAcesso() {
  return emCache("ga4-frequencia", () => ga4.getFrequenciaAcesso());
}
