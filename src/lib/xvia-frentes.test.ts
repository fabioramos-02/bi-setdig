import { test } from "node:test";
import assert from "node:assert/strict";
import { FRENTES, gestaoSgd, nomeModulo, prepararFrentes } from "./xvia-frentes.ts";
import type { TfsItem, TfsSprint } from "./tfs.ts";

const base = { coluna: null, area: "XVIA", sprint: "XVIA\Sprint 1", featureId: null, feature: null, pbiId: null, orgao: null, tags: [], tipoEntrega: null, pendencia: false,
  criadoEm: null, alteradoEm: null, fechadoEm: null, prazo: null, diasSemAtualizar: null, atividadeUst: null, complexidadeUst: null, ust: null, dataExecucao: null, codigoCatalogo: null } as const;
const item = (p: Partial<TfsItem> & Pick<TfsItem, "id" | "tipo" | "titulo" | "estado">): TfsItem => ({ ...base, frente: "X-VIA", epicoId: null, epico: null, ...p } as TfsItem);
const sprints: TfsSprint[] = [{ sprint: "XVIA\Sprint 1", nome: "Sprint 1", inicio: "2026-11-01", fim: "2026-11-14", situacao: "encerrada" } as TfsSprint];

test("frentes somam os módulos e a frase traz a base de cada frente", () => {
  const portal = FRENTES.find((f) => f.id === "canais")!.epicos[0];
  const itens = [
    item({ id: portal, tipo: "Epic", titulo: "Portal", estado: "In Progress" }),
    item({ id: 1, tipo: "Product Backlog Item", titulo: "A", estado: "Done", coluna: "Em Produção", epicoId: portal, epico: "Portal", fechadoEm: "2026-11-10" }),
    item({ id: 2, tipo: "Product Backlog Item", titulo: "B", estado: "Approved", coluna: "A fazer", epicoId: portal, epico: "Portal" }),
  ];
  const r = prepararFrentes(itens, sprints, "2026-12-09");
  const canais = r.frentes.find((f) => f.id === "canais")!;
  assert.equal(canais.total, 2);
  assert.equal(canais.prontos, 1);
  assert.match(r.frase, /1 de 2 entregas da X-VIA estão prontas/);
  assert.equal(canais.destaques[0].id, 1);
});

test("UX ganha nome legível sem mudar o título do TFS", () => {
  assert.equal(nomeModulo("UX - Desgin"), "UX (design das telas)");
  assert.equal(nomeModulo("CMS"), "CMS");
});

test("gestão da SGD conta só itens da SGD fechados no mês e no anterior", () => {
  const itens = [
    item({ id: 10, tipo: "Task", titulo: "[SGD] - T", estado: "Done", frente: "SGD", fechadoEm: "2026-12-02" }),
    item({ id: 11, tipo: "Product Backlog Item", titulo: "[SGD] - P", estado: "Done", frente: "SGD", fechadoEm: "2026-11-20" }),
    item({ id: 12, tipo: "Task", titulo: "X", estado: "Done", frente: "X-VIA", fechadoEm: "2026-12-02" }),
  ];
  const g = gestaoSgd(itens, "2026-12-09");
  assert.deepEqual(g.mes, { tarefas: 1, entregas: 0 });
  assert.deepEqual(g.anterior, { tarefas: 0, entregas: 1 });
  assert.equal(g.recentes[0].titulo, "P");
});
