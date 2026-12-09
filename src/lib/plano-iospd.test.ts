import { test } from "node:test";
import assert from "node:assert/strict";
import { acoesDaReuniao, faltaParaSelo, FILTROS_VAZIOS, filtrarAcoes, passaFiltros, textoPontuacao, type OperationalAction } from "./plano-iospd.ts";

function acao(p: Partial<OperationalAction>): OperationalAction {
  return {
    id: "A01", indicator2027: "1.1", title: "Publicar política", front: "governanca", origin: "zerado_2026",
    weight2027: 1, owner: "SETDIG", action: "Publicar a política de governo digital", deliverable: "Decreto",
    dependencies: [], source: "Resultado final 2026", result2026: { status: "zerado", points: 0, maximum: 2 },
    evidence2027: { question: "Há política?", qualifiers: [], change: "" }, ...p,
  };
}

test("busca ignora acento e caixa", () => {
  const a = acao({ title: "Integração ao CadÚnico" });
  assert.ok(passaFiltros(a, { ...FILTROS_VAZIOS, busca: "cadunico" }));
  assert.ok(!passaFiltros(a, { ...FILTROS_VAZIOS, busca: "nuvem" }));
});

test("filtro de ponto focal aceita ação sem ponto focal", () => {
  const a = acao({ focalPointId: undefined });
  assert.ok(passaFiltros(a, { ...FILTROS_VAZIOS, focal: "sem_ponto_focal" }));
  assert.ok(!passaFiltros(a, { ...FILTROS_VAZIOS, focal: "duda" }));
});

test("ignorar deixa o próprio filtro de fora da contagem", () => {
  const a = acao({ front: "portal" });
  const f = { ...FILTROS_VAZIOS, frente: "governanca" };
  assert.ok(!passaFiltros(a, f));
  assert.ok(passaFiltros(a, f, "frente"));
});

test("ordena pelo indicador com número natural", () => {
  const r = filtrarAcoes([acao({ id: "b", indicator2027: "1.10" }), acao({ id: "a", indicator2027: "1.2" })], FILTROS_VAZIOS);
  assert.deepEqual(r.map((x) => x.id), ["a", "b"]);
});

test("reunião de 18/11 sai da fonte", () => {
  const r = acoesDaReuniao([acao({ id: "x", source: "Reunião de 18/11/2026 com a Duda" }), acao({ id: "y" })]);
  assert.deepEqual(r.map((x) => x.id), ["x"]);
});

test("pontuação de item novo", () => {
  assert.equal(textoPontuacao({ status: "sem_item" }), "não existia em 2026");
  assert.equal(textoPontuacao({ status: "parcial", points: 1, maximum: 2 }), "1,00 de 2,00");
});

test("faltaParaSelo mede até a menor nota do selo de cima", () => {
  const r = {
    fonte: "", mediaNacional: 0, medianaNacional: 0, naoParticiparam: [], ms2025: { selo: "prata" as const, pontos: 87.33 },
    ufs: [
      { uf: "SP", nome: "", total: 82.48, posicao: 1, selo: "prata" as const },
      { uf: "CE", nome: "", total: 83.59, posicao: 2, selo: "prata" as const },
      { uf: "MS", nome: "", total: 74.81, posicao: 3, selo: "bronze" as const },
    ],
  };
  const f = faltaParaSelo(r);
  assert.equal(f?.selo, "prata");
  assert.equal(f?.pontos, 7.67);
  assert.equal(f?.referencia.uf, "SP");
});
