import { test } from "node:test";
import assert from "node:assert/strict";
import { periodoNativo } from "./matomo-client.ts";

const HOJE = "2026-12-11"; // sexta

test("periodoNativo reconhece dia, semana, mês e ano inteiros", () => {
  assert.equal(periodoNativo("2026-05-10", "2026-05-10", HOJE), "day");
  assert.equal(periodoNativo("2026-05-04", "2026-05-10", HOJE), "week"); // seg a dom
  assert.equal(periodoNativo("2026-02-01", "2026-02-28", HOJE), "month");
  assert.equal(periodoNativo("2025-01-01", "2025-12-31", HOJE), "year");
});

test("periodoNativo aceita o período corrente cortado em hoje", () => {
  assert.equal(periodoNativo("2026-12-07", HOJE, HOJE), "week");
  assert.equal(periodoNativo("2026-12-01", HOJE, HOJE), "month");
  assert.equal(periodoNativo("2026-01-01", HOJE, HOJE), "year");
});

test("periodoNativo devolve null para intervalo livre", () => {
  assert.equal(periodoNativo("2026-03-01", "2026-03-15", HOJE), null);
  assert.equal(periodoNativo("2026-05-05", "2026-05-11", HOJE), null); // ter a seg
  assert.equal(periodoNativo("2025-01-01", "2025-06-30", HOJE), null);
});
