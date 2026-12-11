import { test } from "node:test";
import assert from "node:assert/strict";
import { agrupar, codigoCatalogo, frente, lerWidget, login, montarItens, montarSprints, orgaoDaFeature, siglaDoCampo, PRED, SUCC, type WorkItemBruto } from "./tfs-transform.ts";

const HOJE = "2026-10-26";
const SIGLAS = new Set(["SES", "IMASUL", "DETRAN", "SEDMS"]);
const XVIA = "004/2026 - 30524 - XVIA TECNOLOGIA LTDA";
const CATALOGO = { contrato: "Governo do Estado", data: [{ complexidades: [{ valorUst: 3, id: 563 }, { valorUst: 9, id: 565 }] }] };
const CATALOGO_XVIA = {
  contrato: XVIA,
  data: [
    { descricaoAtividade: "DEV.08 - Desenvolvimento de funcionalidade", complexidades: [{ valorUst: 20, id: 565 }] },
    { descricaoAtividade: "NEG.03 - Diagrama", complexidades: [{ valorUst: 4, id: 601 }, { valorUst: 8, id: 602 }] },
  ],
};
const w = (id: number, tipo: string, titulo: string, campos: Record<string, unknown> = {}): WorkItemBruto => ({
  id,
  fields: { "System.WorkItemType": tipo, "System.Title": titulo, "System.State": "New", "System.AreaPath": "XVIA", "System.ChangedDate": "2026-10-20T10:00:00Z", ...campos },
});
const task = (campos: Record<string, unknown>) => montarItens(new Map([[1, null]]), [w(1, "Task", "T", campos)], [CATALOGO, CATALOGO_XVIA], SIGLAS, HOJE)[0];

test("UST pelo catálogo do contrato da Task", () => {
  assert.equal(task({ "Custom.SGI.LancamentoAtividadeID": "565", "Custom.SGI.Empresa": XVIA }).ust, 20);
  assert.equal(task({ "Custom.SGI.LancamentoAtividadeID": "565", "Custom.SGI.Empresa": "Governo do Estado" }).ust, 9);
  assert.equal(task({ "Custom.SGI.LancamentoAtividadeID": "565" }).ust, 9);
  assert.equal(task({ "System.AreaPath": "XVIA\\Customização UST", "Custom.SGI.LancamentoAtividadeID": "565" }).ust, 20);
});

test("código do catálogo pela descrição; várias complexidades ficam sem valor", () => {
  const t = task({ "System.Description": "Catálogo DEV.08 - tela" });
  assert.deepEqual([t.codigoCatalogo, t.ust], ["DEV.08", 20]);
  assert.equal(task({ "System.Description": "Catálogo NEG.03 - diagrama" }).ust, null);
  assert.equal(codigoCatalogo("Catalogo NEG.03/04/05 (definir)"), "NEG.03/04/05");
  assert.equal(codigoCatalogo(null), null);
});

test("frente pela área, título, épico SGD e contrato da Task", () => {
  assert.equal(frente("XVIA\\SGD\\Interno"), "SGD");
  assert.equal(frente("XVIA\\SGDX"), "X-VIA");
  assert.equal(frente("XVIA", "Product Backlog Item", "Tela", null, 1333593), "SGD");
  assert.equal(frente("XVIA\\SGD", "Task", "[SGD] - Integrar", XVIA), "X-VIA");
  assert.equal(frente("XVIA\\Customização UST", "Task", "Doc", "Governo do Estado"), "SGD");
  assert.equal(frente("XVIA", "Task", "Protótipo"), "Não identificado");
});

test("hierarquia, órgão, pendência e tipo de entrega", () => {
  const arvore = new Map<number, number | null>([[1, null], [2, 1], [3, 2], [4, 3], [5, 2]]);
  const itens = montarItens(arvore, [
    w(1, "Epic", "Serviços"),
    w(2, "Feature", "[SES] - Saúde"),
    w(3, "Product Backlog Item", "Cartão", { "System.BoardColumn": "Impedido" }),
    w(4, "Task", "AS IS", { "System.State": "Done" }),
    w(5, "Bug", "Erro", { "System.BoardColumn": "Área de Negócios", "System.Tags": "Bug; Dependência" }),
  ], [CATALOGO], SIGLAS, HOJE);
  const [, , pbi, t, bug] = itens;
  assert.deepEqual([t.epico, t.feature, t.pbiId, t.orgao], ["Serviços", "[SES] - Saúde", 3, "SES"]);
  assert.deepEqual([pbi.pendencia, bug.pendencia, t.pendencia], [true, true, false]);
  assert.deepEqual([bug.tipoEntrega, pbi.tipoEntrega], ["Negócio", null]);
  assert.equal(pbi.diasSemAtualizar, 6);
});

test("responsável, dependências e órgão do campo", () => {
  const url = "https://tfs/_apis/wit/workItems/";
  const [item] = montarItens(new Map([[1, null]]), [w(1, "Product Backlog Item", "A", { "System.AssignedTo": "Maycon <FAZENDA/malisboa>", "Custom.SGD.OrgaosSecretarias": "CGE MS: Controladoria" })], [CATALOGO], SIGLAS, HOJE, new Map([[1, [{ rel: PRED, url: url + "7" }, { rel: SUCC, url: url + "9" }, { rel: "System.LinkTypes.Related", url: url + "8" }]]]));
  assert.deepEqual([item.responsavel, item.dependeDe, item.trava, item.orgao, item.orgaoOrigem], ["Maycon", [7], [9], "CGEMS", "campo"]);
  assert.equal(login({ displayName: "Fabio", uniqueName: "SEGOV\\framos" }), "segov\\framos");
  assert.equal(siglaDoCampo("FERTEL - Rede Educativa MS: Fundação"), "FERTELEDUCATIVAMS");
  assert.equal(orgaoDaFeature("[SS] IMASUL", SIGLAS), "IMASUL");
});

test("sprints, widgets e agrupamento", () => {
  assert.deepEqual(montarSprints([{ path: "XVIA\\Sprint 5", name: "Sprint 5", attributes: { startDate: "2026-10-14T00:00:00Z", finishDate: "2026-10-27T00:00:00Z", timeFrame: "current" } }]), [
    { sprint: "XVIA\\Sprint 5", nome: "Sprint 5", inicio: "2026-10-14", fim: "2026-10-27", situacao: "atual" },
  ]);
  assert.deepEqual(lerWidget({ name: "BUG", position: { row: 2, column: 3 }, settings: '{"queryId": "q1"}' }), { titulo: "BUG", queryId: "q1", groupBy: null, ordem: [2, 3] });
  assert.equal(lerWidget({ name: "Work", settings: "não é json" }), null);
  assert.deepEqual(agrupar(["XVIA\\Sprint 7", "XVIA\\Sprint 7", "XVIA", null], "System.IterationPath"), [
    { rotulo: "Sprint 7", qtd: 2 },
    { rotulo: "Sem sprint", qtd: 1 },
    { rotulo: "Sem valor", qtd: 1 },
  ]);
});
