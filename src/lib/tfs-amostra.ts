/**
 * Backlog sintético do TFS, só para os testes de `xvia-*.test.ts`. A página lê o TFS ao
 * vivo (ADR-019); aqui não há dado real. Passa pelo mesmo `montarItens` da página, com
 * os catálogos de UST mantidos à mão. Cobre: duas frentes (X-VIA e SGD) e tarefa sem
 * contrato, tarefa aberta, entrega em produção, atrasada, sem sprint, aguardando decisão, impedida e
 * dependência entre entregas.
 */
import fs from "node:fs";
import { montarItens, montarSprints, PRED, SUCC, type CatalogoUst, type Relacao, type WorkItemBruto } from "./server/tfs-transform.ts";
import type { TfsItem, TfsSprint } from "./tfs.ts";

export const HOJE_AMOSTRA = "2026-11-11";
const XVIA = "004/2026 - 30524 - XVIA TECNOLOGIA LTDA";

const catalogo = (n: string): CatalogoUst => JSON.parse(fs.readFileSync(`datasets/tfs/v1/${n}.json`, "utf8"));

const sprints: TfsSprint[] = montarSprints([
  { path: "XVIA\\Sprint 5", name: "Sprint 5", attributes: { startDate: "2026-10-14", finishDate: "2026-10-27", timeFrame: "past" } },
  { path: "XVIA\\Sprint 6", name: "Sprint 6", attributes: { startDate: "2026-10-28", finishDate: "2026-11-17", timeFrame: "current" } },
  { path: "XVIA\\Sprint 7", name: "Sprint 7", attributes: { startDate: "2026-11-18", finishDate: "2026-12-01", timeFrame: "future" } },
]);

// [id, pai, tipo, título, campos]
type Linha = [number, number | null, string, string, Record<string, unknown>?];
const PBI = "Product Backlog Item";
const linhas: Linha[] = [
  [1, null, "Epic", "CMS"],
  [2, 1, "Feature", "[SES] - Saúde"],
  [3, 2, PBI, "Cartão do SUS", { "System.State": "Done", "System.BoardColumn": "Em Produção", "System.IterationPath": "XVIA\\Sprint 5", "Microsoft.VSTS.Common.ClosedDate": "2026-10-25" }],
  [4, 2, PBI, "Agendar consulta", { "System.State": "Committed", "System.BoardColumn": "Em Desenvolvimento", "System.IterationPath": "XVIA\\Sprint 6", "Microsoft.VSTS.Scheduling.TargetDate": "2026-11-01", "System.AssignedTo": "Ana Souza <SEGOV/asouza>" }],
  [5, 2, PBI, "Regra do exame", { "System.BoardColumn": "Aguardando decisão", "System.AssignedTo": "Bia Lima <SEGOV/blima>" }],
  [6, 2, "Bug", "Erro no login", { "System.State": "Committed", "System.BoardColumn": "Impedido", "System.IterationPath": "XVIA\\Sprint 6" }],
  [7, 4, "Task", "Tela de agendamento", { "System.State": "Done", "Custom.SGI.Empresa": XVIA, "Custom.SGI.LancamentoAtividadeID": "565", "Custom.SGI.AtividadeUST": "DEV.08 - Desenvolvimento", "Custom.SGI.DataExecucao": "2026-11-05" }],
  [8, 3, "Task", "Publicação", { "System.State": "Done", "Custom.SGI.Empresa": XVIA, "Custom.SGI.LancamentoAtividadeID": "565", "Custom.SGI.DataExecucao": "2026-10-20" }],
  [9, 1, "Feature", "[DETRAN] Veículos"],
  [10, 9, PBI, "Licenciamento", { "System.State": "Committed", "System.BoardColumn": "Em Desenvolvimento", "System.IterationPath": "XVIA\\Sprint 5" }],
  [11, 9, PBI, "Multas", {}],
  [12, null, "Epic", "[SGD] - Gestão do projeto", { "System.AreaPath": "XVIA\\SGD" }],
  [13, 12, "Feature", "[SGD] Cronograma", { "System.AreaPath": "XVIA\\SGD" }],
  [14, 13, PBI, "[SGD] Plano de entregas", { "System.AreaPath": "XVIA\\SGD", "System.State": "Committed", "System.BoardColumn": "Em Desenvolvimento", "System.IterationPath": "XVIA\\Sprint 5" }],
  [15, 13, PBI, "[SGD] Relatório mensal", { "System.AreaPath": "XVIA\\SGD", "System.BoardColumn": "Área de Negócios", "System.IterationPath": "XVIA\\Sprint 6", "Microsoft.VSTS.Scheduling.TargetDate": "2026-11-05" }],
  [16, 14, "Task", "[SGD] Revisar plano", { "System.AreaPath": "XVIA\\SGD", "Custom.SGI.Empresa": "Governo do Estado", "Custom.SGI.LancamentoAtividadeID": "563" }],
  [17, 11, "Task", "Protótipo", {}],
  [18, 4, "Task", "Testes do agendamento", { "System.State": "Active", "Custom.SGI.Empresa": XVIA }],
];

const brutos: WorkItemBruto[] = linhas.map(([id, , tipo, titulo, campos]) => ({
  id,
  fields: { "System.WorkItemType": tipo, "System.Title": titulo, "System.State": "New", "System.AreaPath": "XVIA", "System.IterationPath": "XVIA", "System.ChangedDate": "2026-11-01T10:00:00Z", "System.CreatedDate": "2026-09-01T10:00:00Z", ...campos },
}));
const url = "https://tfs/_apis/wit/workItems/";
// 4 depende de 3; 10 trava 11.
const relacoes = new Map<number, Relacao[]>([
  [4, [{ rel: PRED, url: url + 3 }]],
  [3, [{ rel: SUCC, url: url + 4 }]],
  [10, [{ rel: SUCC, url: url + 11 }]],
  [11, [{ rel: PRED, url: url + 10 }]],
]);

export function amostraTfs(): { itens: TfsItem[]; sprints: TfsSprint[] } {
  const itens = montarItens(new Map(linhas.map(([id, pai]) => [id, pai])), brutos, [catalogo("catalogo-ust"), catalogo("catalogo-ust-xvia")], new Set(["SES", "DETRAN"]), HOJE_AMOSTRA, relacoes);
  return { itens, sprints };
}
