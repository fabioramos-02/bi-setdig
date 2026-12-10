/** Guarda o mapa das fontes (docs/fontes-de-dados.md): toda fonte e todo dataset
 *  publicado no catalog.json, e toda pasta de datasets/, precisa estar explicado lá.
 *  Falhou? Acrescente a seção ou o dataset no documento, no mesmo commit. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const raiz = process.cwd();
const doc = fs.readFileSync(path.join(raiz, "docs", "fontes-de-dados.md"), "utf-8");
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, "datasets", "catalog.json"), "utf-8")) as {
  source: string;
  dataset: string;
}[];
const secoes = new Set([...doc.matchAll(/^## (\S+)\s*$/gm)].map((m) => m[1]));
/** Pastas de apoio que não são fonte de dado. */
const NAO_FONTE = new Set(["logs", "_logs"]);

test("toda fonte do catalog.json tem seção no mapa de fontes", () => {
  const faltando = [...new Set(catalogo.map((c) => c.source))].filter((s) => !secoes.has(s));
  assert.deepEqual(faltando, [], `Sem seção "## <fonte>" em docs/fontes-de-dados.md: ${faltando.join(", ")}`);
});

test("toda pasta de datasets/ tem seção no mapa de fontes", () => {
  const pastas = fs
    .readdirSync(path.join(raiz, "datasets"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && !NAO_FONTE.has(d.name))
    .map((d) => d.name);
  const faltando = pastas.filter((p) => !secoes.has(p));
  assert.deepEqual(faltando, [], `Sem seção "## <pasta>" em docs/fontes-de-dados.md: ${faltando.join(", ")}`);
});

test("todo dataset do catalog.json aparece na seção da sua fonte", () => {
  const blocos = new Map<string, string>();
  const partes = doc.split(/^## /m).slice(1);
  for (const p of partes) blocos.set(p.split(/\s/)[0], p);
  const faltando = catalogo
    .filter((c) => !(blocos.get(c.source) ?? "").includes(`\`${c.dataset}\``))
    .map((c) => `${c.source}/${c.dataset}`);
  assert.deepEqual(faltando, [], `Dataset sem menção na seção da fonte: ${faltando.join(", ")}`);
});
