import { test } from "node:test";
import assert from "node:assert/strict";
import { cruzarAcessosCenso } from "./acessos-censo.ts";
import type { OrgaoCenso } from "./censo.ts";

const censo = (orgaoSigla: string, n: number) =>
  ({ orgaoSigla, orgaoNome: orgaoSigla, cartas: Array.from({ length: n }, () => ({})) }) as unknown as OrgaoCenso;

test("cruza acessos e declarados, sem misturar SAD e SEAD", () => {
  const linhas = cruzarAcessosCenso(
    [
      { orgaoSigla: "SEFAZ MS", visitas: 10 },
      { orgaoSigla: "SEFAZ MS", visitas: 5 },
      { orgaoSigla: "SEAD", visitas: 8 },
      { orgaoSigla: "SAD", visitas: 2 },
    ],
    [censo("SEFAZ", 3), censo("SAD", 24), censo("SEILOG", 0)],
    new Map([["SEFAZ MS", 4], ["SEAD", 2], ["SAD", 1], ["SEILOG", 3]]),
  );
  assert.deepEqual(linhas, [
    { orgaoSigla: "SEFAZ MS", acessos: 15, cartasAtivas: 4, declarados: 3 },
    { orgaoSigla: "SEAD", acessos: 8, cartasAtivas: 2, declarados: null },
    { orgaoSigla: "SAD", acessos: 2, cartasAtivas: 1, declarados: 24 },
    { orgaoSigla: "SEILOG", acessos: 0, cartasAtivas: 3, declarados: null },
  ]);
});
