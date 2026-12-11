/**
 * Dados do Matomo buscados ao vivo pelas páginas (nada é gravado em disco).
 * Server-only: lê MATOMO_TOKEN via matomo-client. Cada consulta fica 15 min
 * no cache em memória (cache.ts) para não repetir a mesma chamada a cada visita.
 *
 * Os 4 períodos fixos do filtro (dia/semana/mês/ano correntes) viram intervalos
 * pelo mesmo `intervaloDoBucket` que o navegador usa; o matomo-client troca esses
 * intervalos pelo período nativo do Matomo (pré-calculado, rápido).
 */
import * as matomo from "./matomo-client.ts";
import * as t from "./matomo-transform.ts";
import { perfilFiltroLive, topServicosLive } from "./perfil-live.ts";
import { demandaPorOrgao, joinVisitas } from "./cartas-visitas.ts";
import { emCache } from "./cache.ts";
import { intervaloDoBucket } from "../period-filter.ts";
import { getCatalogoPerfis, type CartaRelacao, type NavegacaoPerfilEventos, type PeriodoFixo, type Site } from "../data.ts";

/** Início da série de visitas: o usuário compara "Ano" com o ano anterior inteiro. */
export const DATA_MINIMA = "2024-01-01";
const CHAVES: PeriodoFixo[] = ["dia", "semana", "mes", "ano"];

export function limitesPeriodo(): { min: string; max: string } {
  return { min: DATA_MINIMA, max: matomo.hojeMS() };
}

/** Roda `buscar` para o dia, a semana, o mês e o ano correntes, em paralelo. */
export async function porPeriodoFixo<T>(buscar: (inicio: string, fim: string) => Promise<T>): Promise<Record<PeriodoFixo, T>> {
  const { min, max } = limitesPeriodo();
  const valores = await Promise.all(
    CHAVES.map((tipo) => {
      const { inicio, fim } = intervaloDoBucket({ tipo, dataRef: max }, min, max);
      return buscar(inicio, fim);
    }),
  );
  return Object.fromEntries(CHAVES.map((k, i) => [k, valores[i]])) as Record<PeriodoFixo, T>;
}

/** Separa um registro por período em um registro por campo. */
export function porCampo<T extends object, K extends keyof T>(r: Record<PeriodoFixo, T>, campo: K): Record<PeriodoFixo, T[K]> {
  return Object.fromEntries(CHAVES.map((k) => [k, r[k][campo]])) as Record<PeriodoFixo, T[K]>;
}

/** Páginas visitadas no período (base de vários relatórios: busca, serviços, cartas). */
function paginas(inicio: string, fim: string) {
  return emCache(`paginas:${inicio}:${fim}`, () => matomo.getPageUrls(inicio, fim, -1));
}

/** Tudo o que a página do Portal Único mostra para um período. */
export function relatorioPortalMs(inicio: string, fim: string, inventario: CartaRelacao[]) {
  // O tamanho do inventário entra na chave: se o banco das cartas falhar (lista vazia),
  // o relatório sem cartas não fica 15 min no lugar do completo quando o banco volta.
  return emCache(`portal-ms:${inicio}:${fim}:${inventario.length}`, async () => {
    const [browsersRaw, deviceTypeRaw, visitTimeRaw, cityRaw, pageUrlsRaw, searchRaw, entryRaw, outlinksRaw] = await Promise.all([
      matomo.getBrowsers(inicio, fim),
      matomo.getDeviceType(inicio, fim),
      matomo.getVisitTime(inicio, fim),
      matomo.getCity(inicio, fim, 200),
      paginas(inicio, fim),
      matomo.getSiteSearchKeywords(inicio, fim, -1),
      matomo.getEntryPages(inicio, fim, 20),
      matomo.getOutlinks(inicio, fim, 50),
    ]);
    const { termos: busca, total: buscaTotal } = t.mergeSearch(t.searchKeywords(searchRaw), t.searchFromUrls(pageUrlsRaw), 20);
    return {
      navegadores: t.topNWithOthers(browsersRaw, "navegador", 4),
      dispositivos: t.topNWithOthers(deviceTypeRaw, "dispositivo", 2),
      horarios: t.visitTime(visitTimeRaw),
      geografia: t.citiesMs(cityRaw),
      paginas: t.topPages(pageUrlsRaw, 20),
      busca,
      buscaTotal,
      portasEntrada: t.entryPages(entryRaw, 20),
      fugaHub: t.outlinks(outlinksRaw, 40),
      perfil: perfilFiltroLive(pageUrlsRaw, getCatalogoPerfis()),
      servicosMaisAcessados: topServicosLive(pageUrlsRaw, inventario, 15),
      demandaPorOrgao: demandaPorOrgao(pageUrlsRaw, inventario),
    };
  });
}

/** Visitas por dia desde DATA_MINIMA até hoje (tendência e comparação com o ano anterior). */
export function visitasDiarias() {
  const { min, max } = limitesPeriodo();
  return emCache(`diarias:${min}:${max}`, async () => t.visitsDaily(await matomo.getVisitsSummaryDaily(min, max)));
}

/** Sites acompanhados no Matomo, por nome. Pula site sem endereço (não dá para linkar). */
export function sites(): Promise<Site[]> {
  return emCache("sites", async () =>
    (await matomo.getSites())
      .map((s) => ({ idsite: Number(s.idsite ?? 0), nome: (s.name ?? "").trim(), url: (s.main_url ?? "").trim() }))
      .filter((s) => s.nome && s.url)
      .sort((a, b) => a.nome.toLowerCase().localeCompare(b.nome.toLowerCase())),
  );
}

/** Cliques nas abas de perfil e nos serviços dentro delas — porta de transform/eventos_perfil.py. */
export function eventosPerfil(inicio: string, fim: string): Promise<NavegacaoPerfilEventos> {
  return emCache(`eventos-perfil:${inicio}:${fim}`, async () => {
    const [abas, servicos] = await Promise.all([
      matomo.getEventNames(inicio, fim, "eventCategory==Navegacao_Perfil;eventAction==Clique_Aba"),
      matomo.getEventNames(inicio, fim, "eventCategory==Navegacao_Perfil;eventAction==Clique_Servico"),
    ]);
    const cliquesAba = (abas ?? []).map((r) => ({ perfil: r.label ?? "Desconhecido", cliques: Number(r.nb_events) || 0 }));
    const cliquesServico = (servicos ?? []).map((r) => {
      const label = r.label ?? "";
      const i = label.indexOf(" - "); // nome do evento: "Perfil - Serviço"
      return {
        perfil: i >= 0 ? label.slice(0, i) : "Desconhecido",
        servico: i >= 0 ? label.slice(i + 3) : label,
        cliques: Number(r.nb_events) || 0,
      };
    });
    cliquesAba.sort((a, b) => b.cliques - a.cliques);
    cliquesServico.sort((a, b) => b.cliques - a.cliques);
    return { cliquesAba, cliquesServico };
  });
}

/** Visitas por carta de serviço no período, como pares [slug, visitas]. */
export async function acessosPorCarta(inicio: string, fim: string, inventario: CartaRelacao[]): Promise<[string, number][]> {
  return joinVisitas(await paginas(inicio, fim), inventario).porCarta.map((c) => [c.slug, c.visitas]);
}

/** Acessos por carta de 01/01 a 21/10/2026, antes da falha na contagem de visitas.
 * Período fechado: não reage ao filtro. shortcut: o Matomo dá HTTP 500 com páginas sem
 * limite num intervalo tão longo; o teto de 5000 páginas perde só cartas quase sem acesso
 * (99,9% das visitas conferidas em 11/12/2026). Somar mês a mês se precisar do resto. */
export function acessosAteQueda(inventario: CartaRelacao[]): Promise<[string, number][]> {
  return emCache("acessos-ate-queda", async () =>
    joinVisitas(await matomo.getPageUrls("2026-01-01", "2026-10-21", 5000), inventario).porCarta.map((c) => [c.slug, c.visitas]),
  );
}

/** Lista de sites, ou vazia se o Matomo não responder (o menu não pode derrubar a página). */
export function sitesOuVazio(): Promise<Site[]> {
  // O menu de todas as páginas usa esta lista: com o Matomo fora, a lista vazia fica 2 min
  // guardada para cada clique não esperar o tempo-limite da conexão de novo.
  return emCache(
    "menu-sites",
    () =>
      sites().catch((exc) => {
        console.error("[sites] Matomo indisponível:", exc);
        return [];
      }),
    2 * 60 * 1000,
  );
}
