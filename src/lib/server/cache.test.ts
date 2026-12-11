import { test } from "node:test";
import assert from "node:assert/strict";
import { emCache } from "./cache.ts";

test("emCache reaproveita a consulta dentro da validade", async () => {
  let chamadas = 0;
  const buscar = async () => ++chamadas;
  assert.equal(await emCache("t-reuso", buscar), 1);
  assert.equal(await emCache("t-reuso", buscar), 1);
  assert.equal(chamadas, 1);
});

test("emCache consulta de novo depois de vencer", async () => {
  let chamadas = 0;
  const buscar = async () => ++chamadas;
  await emCache("t-vence", buscar, -1);
  await emCache("t-vence", buscar, -1);
  assert.equal(chamadas, 2);
});

test("emCache não guarda falha", async () => {
  await assert.rejects(emCache("t-falha", async () => { throw new Error("fora"); }));
  await new Promise((r) => setImmediate(r));
  assert.equal(await emCache("t-falha", async () => "ok"), "ok");
});
