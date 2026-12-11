/**
 * Backlog do projeto X-VIA no TFS on-prem, buscado ao vivo (só responde na rede
 * do Governo). Porta de data-platform/extract/tfs.py + a orquestração do run.py.
 * Server-only: lê TFS_PAT. Cada consulta fica 15 min no cache em memória.
 *
 * As consultas vivem no TFS, em `Shared Queries/BI SETDIG`: quem abre o TFS vê
 * o mesmo recorte do BI. Sem a consulta salva, roda a mesma WIQL inline.
 */
import { consultadoEm, emCache } from "./cache.ts";
import { getTfsCatalogosUst, getTfsStakeholders } from "../data.ts";
import { agrupar, lerWidget, montarItens, montarSprints, type CatalogoUst, type Relacao, type WorkItemBruto } from "./tfs-transform.ts";
import type { TfsItem, TfsSprint } from "../tfs.ts";
import type { WidgetPainel } from "../tfs-painel.ts";

const TFS_URL = (process.env.TFS_URL ?? "https://tfs.sgi.ms.gov.br/tfs/Global").replace(/\/+$/, "");
const TFS_PAT = process.env.TFS_PAT ?? "";
const PROJETO = "XVIA";
const RAIZ_TIME = `${TFS_URL}/${PROJETO}/${encodeURIComponent("XVIA Team")}`;
const PASTA_QUERIES = "Shared Queries/BI SETDIG";
// Dashboard do time (XVIA/_dashboards/dashboard/<id>): card novo lá aparece aqui.
const DASHBOARD_TIME = "85ffe596-bdda-4268-83ee-e78fd55d3569";

const CAMPOS = [
  "System.Id", "System.WorkItemType", "System.Title", "System.State", "System.Description",
  "System.BoardColumn", "System.AreaPath", "System.IterationPath", "System.Tags",
  "System.CreatedDate", "System.ChangedDate", "Microsoft.VSTS.Common.ClosedDate",
  "Microsoft.VSTS.Scheduling.StartDate", "Microsoft.VSTS.Scheduling.TargetDate",
  "Microsoft.VSTS.Scheduling.Effort", "System.AssignedTo",
  "Custom.SGI.Faturado", "Custom.SGI.DataFaturamento", "Custom.SGI.VersaoSDP",
  "Custom.SGD.OrgaosSecretarias",
  "Custom.SGI.Empresa", "Custom.SGI.AtividadeUST", "Custom.SGI.ComplexidadeUST",
  "Custom.SGI.LancamentoAtividadeID", "Custom.SGI.DataExecucao",
];

const BACKLOG_COMPLETO = `
  SELECT [System.Id], [System.WorkItemType], [System.Title], [System.State], [System.BoardColumn]
  FROM WorkItemLinks
  WHERE ([Source].[System.TeamProject] = @project
         AND [Source].[System.WorkItemType] = 'Epic'
         AND [Source].[System.State] <> 'Removed')
    AND ([System.Links.LinkType] = 'System.LinkTypes.Hierarchy-Forward')
    AND ([Target].[System.State] <> 'Removed')
  MODE (Recursive)`;

class NaoEncontrado extends Error {}

/** Caminho relativo a `{raiz}/_apis/`; 3 tentativas em 5xx/429. */
async function pedir<T>(metodo: "GET" | "POST", caminho: string, opcoes: { raiz?: string; params?: Record<string, string>; json?: object } = {}): Promise<T> {
  if (!TFS_PAT) throw new Error("TFS_PAT não definido");
  const url = new URL(`${opcoes.raiz ?? `${TFS_URL}/${PROJETO}`}/_apis/${caminho}`);
  url.search = new URLSearchParams({ "api-version": "4.1", ...opcoes.params }).toString();
  for (let tentativa = 0; ; tentativa++) {
    const r = await fetch(url, {
      method: metodo,
      redirect: "manual",
      headers: {
        Authorization: "Basic " + Buffer.from(":" + TFS_PAT).toString("base64"),
        Accept: "application/json",
        ...(opcoes.json ? { "Content-Type": "application/json" } : {}),
      },
      body: opcoes.json ? JSON.stringify(opcoes.json) : undefined,
      signal: AbortSignal.timeout(60_000),
    });
    if ([429, 500, 502, 503, 504].includes(r.status) && tentativa < 2) {
      await new Promise((ok) => setTimeout(ok, 1000 * 2 ** tentativa));
      continue;
    }
    if ([301, 302, 401].includes(r.status) || (r.headers.get("content-type") ?? "").includes("html")) {
      throw new Error(`TFS recusou o PAT em ${url.pathname} (HTTP ${r.status})`);
    }
    if (r.status === 404) throw new NaoEncontrado(url.pathname);
    if (!r.ok) throw new Error(`TFS ${url.pathname} -> HTTP ${r.status}`);
    const corpo = await r.text();
    return (corpo ? JSON.parse(corpo) : {}) as T;
  }
}

type RespostaWiql = { workItems?: { id: number }[]; workItemRelations?: { source?: { id: number } | null; target?: { id: number } | null }[] };

/** Consulta salva "Backlog completo" (ou a mesma WIQL inline) -> {id: pai} dos Epics abertos. */
async function arvore(): Promise<Map<number, number | null>> {
  let resp: RespostaWiql;
  try {
    const { id } = await pedir<{ id: string }>("GET", `wit/queries/${PASTA_QUERIES}/Backlog completo`);
    resp = await pedir<RespostaWiql>("GET", `wit/wiql/${id}`);
  } catch (exc) {
    if (!(exc instanceof NaoEncontrado)) throw exc;
    resp = await pedir<RespostaWiql>("POST", "wit/wiql", { json: { query: BACKLOG_COMPLETO } });
  }
  const saida = new Map<number, number | null>();
  for (const rel of resp.workItemRelations ?? []) if (rel.target) saida.set(rel.target.id, rel.source?.id ?? null);
  return saida;
}

/** Work items em lotes de 200 (limite da API). A API não junta `$expand` com `fields`. */
async function emLotes<T>(ids: number[], params: Record<string, string>): Promise<T[]> {
  const lotes = [];
  for (let i = 0; i < ids.length; i += 200) {
    lotes.push(pedir<{ value?: T[] }>("GET", "wit/workitems", { raiz: TFS_URL, params: { ids: ids.slice(i, i + 200).join(","), ...params } }));
  }
  return (await Promise.all(lotes)).flatMap((r) => r.value ?? []);
}

/** Ids que a consulta salva devolve: plana -> workItems; em árvore -> alvos distintos. */
async function idsDaQuery(queryId: string): Promise<number[]> {
  const resp = await pedir<RespostaWiql>("GET", `wit/wiql/${queryId}`);
  if (resp.workItems) return resp.workItems.map((w) => w.id);
  return [...new Set((resp.workItemRelations ?? []).flatMap((r) => (r.target ? [r.target.id] : [])))];
}

/** 1 linha por work item do backlog da X-VIA. Catálogos de UST e siglas são manuais (datasets/tfs). */
export function itensTfs(catalogos: CatalogoUst[], siglas: Set<string>): Promise<TfsItem[]> {
  return emCache("tfs-itens", async () => {
    const arv = await arvore();
    const ids = [...arv.keys()];
    const [brutos, comRelacoes] = await Promise.all([
      emLotes<WorkItemBruto>(ids, { fields: CAMPOS.join(",") }),
      emLotes<{ id: number; relations?: Relacao[] }>(ids, { $expand: "relations" }),
    ]);
    const relacoes = new Map(comRelacoes.map((w) => [w.id, w.relations ?? []]));
    return montarItens(arv, brutos, catalogos, siglas, new Date().toISOString().slice(0, 10), relacoes);
  });
}

export function sprintsTfs(): Promise<TfsSprint[]> {
  return emCache("tfs-sprints", async () => montarSprints((await pedir<{ value?: Parameters<typeof montarSprints>[0] }>("GET", "work/teamsettings/iterations", { raiz: RAIZ_TIME })).value ?? []));
}

/** Cards e gráficos do dashboard do time: roda a consulta de cada um. */
export function painelTimeTfs(): Promise<WidgetPainel[]> {
  return emCache("tfs-painel", async () => {
    const { widgets = [] } = await pedir<{ widgets?: Parameters<typeof lerWidget>[0][] }>("GET", `dashboard/dashboards/${DASHBOARD_TIME}`, {
      raiz: RAIZ_TIME,
      params: { "api-version": "4.1-preview.2" },
    });
    const lidos = widgets.map(lerWidget).filter((w) => w !== null);
    lidos.sort((a, b) => a.ordem[0] - b.ordem[0] || a.ordem[1] - b.ordem[1]);
    return Promise.all(
      lidos.map(async (w): Promise<WidgetPainel> => {
        const ids = await idsDaQuery(w.queryId);
        if (!w.groupBy) return { titulo: w.titulo, tipo: "numero", total: ids.length };
        const itens = await emLotes<WorkItemBruto>(ids, { fields: w.groupBy });
        return { titulo: w.titulo, tipo: "grafico", total: ids.length, grupos: agrupar(itens.map((it) => it.fields?.[w.groupBy!]), w.groupBy) };
      }),
    );
  });
}

/** Itens, sprints e painel do time, juntos; null se o TFS não respondeu. */
export async function backlogTfs(): Promise<{ itens: TfsItem[]; sprints: TfsSprint[]; painel: WidgetPainel[]; consultadoEm: string } | null> {
  try {
    const siglas = new Set(getTfsStakeholders().map((s) => s.sigla));
    const [itens, sprints, painel] = await Promise.all([itensTfs(getTfsCatalogosUst(), siglas), sprintsTfs(), painelTimeTfs()]);
    return { itens, sprints, painel, consultadoEm: (consultadoEm("tfs-itens") ?? new Date()).toISOString() };
  } catch (exc) {
    console.error("[tfs] indisponível:", exc);
    return null;
  }
}
