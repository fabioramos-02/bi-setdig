import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularCadencia } from "./ga4-client.ts";

const linha = (...v: number[]) => ({ metricValues: v.map((x) => ({ value: String(x) })) });
const dia = (nth: number, ativos: number) => ({ dimensionValues: [{ value: "semana_passada" }, { value: String(nth) }], metricValues: [{ value: String(ativos) }] });

test("calcularCadencia combina ativos e retenção (igual ao transform/frequencia.py)", () => {
  const r = calcularCadencia(linha(100, 400, 1000, 2800, 700), [dia(0, 200), dia(1, 50), dia(7, 20), dia(30, 10)], "2026-12-03 a 2026-12-09");
  assert.equal(r.stickinessPct, 10);
  assert.equal(r.fidelidadeSemanaPct, 40);
  assert.equal(r.sessoesPorUsuario, 4);
  assert.equal(r.diasEntreAcessos, 7);
  assert.deepEqual([r.cohortTamanho, r.retencaoD1Pct, r.retencaoD7Pct, r.retencaoD30Pct], [200, 25, 10, 5]);
});

test("calcularCadencia sem dado não divide por zero", () => {
  const r = calcularCadencia(undefined, [], "");
  assert.equal(r.stickinessPct, 0);
  assert.equal(r.diasEntreAcessos, null);
  assert.equal(r.retencaoD1Pct, 0);
});
