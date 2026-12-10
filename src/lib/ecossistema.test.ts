import { test } from "node:test";
import assert from "node:assert/strict";
import { contagemPorAmbiente, dataCurta, opcoesComContagem, formulariosDasCartas, orgaoDoNome, orgaosDaLista, siglasConhecidas } from "./ecossistema.ts";
import type { CartaRelacao } from "./data.ts";

const carta = (p: Partial<CartaRelacao>): CartaRelacao => ({
  titulo: "X", nomePopular: null, slug: "x1", orgao: "Órgão", orgaoSigla: "IAGRO", categoria: "agro",
  publico: null, publicoEspecifico: [], ativo: true, digital: true, online: true, destaque: false,
  custo: null, tempoTotal: null, tipoTempo: null, urlExterno: null, updatedAt: null, ...p,
});

test("formulariosDasCartas pega só carta ativa que leva ao formulário do portal", () => {
  const cartas = [
    carta({ titulo: "B", urlExterno: "https://www.ms.gov.br/workspace/formularios/b9" }),
    carta({ titulo: "A", urlExterno: "https://www.ms.gov.br/workspace/formularios/a1", slug: "a", categoria: "saude" }),
    carta({ titulo: "Outro sistema", urlExterno: "https://meudetran.ms.gov.br" }),
    carta({ titulo: "Inativa", ativo: false, urlExterno: "https://www.ms.gov.br/workspace/formularios/c" }),
  ];
  const f = formulariosDasCartas(cartas);
  assert.deepEqual(f.map((x) => x.titulo), ["A", "B"]);
  assert.equal(f[0].linkCarta, "https://www.ms.gov.br/saude/a");
  assert.equal(f[0].linkFormulario, "https://www.ms.gov.br/workspace/formularios/a1");
});

test("formulariosDasCartas sem categoria não inventa link da carta", () => {
  const f = formulariosDasCartas([carta({ categoria: null, urlExterno: "https://www.ms.gov.br/workspace/formularios/z" })]);
  assert.equal(f[0].linkCarta, null);
});

test("contagemPorAmbiente soma por ambiente", () => {
  assert.deepEqual(
    contagemPorAmbiente([{ titulo: "a", ambiente: "prod" }, { titulo: "b", ambiente: "prod" }, { titulo: "c", ambiente: "hom" }]),
    { prod: 2, hom: 1, dev: 0 },
  );
});

const SIGLAS = siglasConhecidas([
  { orgaoSigla: "SEJUSP" }, { orgaoSigla: "CBMMS" }, { orgaoSigla: "DETRAN" }, { orgaoSigla: "IAGRO" },
  { orgaoSigla: "SES" }, { orgaoSigla: "SEFAZ MS" },
]);

test("siglasConhecidas usa a primeira palavra da sigla", () => {
  assert.ok(SIGLAS.has("SEFAZ"));
  assert.ok(!SIGLAS.has("MS"));
});

test("orgaoDoNome: vinculada vence a secretaria, em qualquer ordem", () => {
  assert.equal(orgaoDoNome("CRAF - CBMMS - SEJUSP", SIGLAS), "CBMMS");
  assert.equal(orgaoDoNome("CRONOS - SEJUSP - CBMMS", SIGLAS), "CBMMS");
});

test("orgaoDoNome: acento, apelido e sigla colada", () => {
  assert.equal(orgaoDoNome("FISCALIZAÇÃO - PREPRODUCAO - DETRAN", SIGLAS), "DETRAN");
  assert.equal(orgaoDoNome("SIGO - SESJUSP", SIGLAS), "SEJUSP");
  assert.equal(orgaoDoNome("BI - CBMMS- SEJUSP", SIGLAS), "CBMMS");
  assert.equal(orgaoDoNome("e-Saniagro - IAGRO - MS", SIGLAS), "IAGRO");
});

test("orgaoDoNome sem sigla conhecida não chuta", () => {
  assert.equal(orgaoDoNome("Portal ms.gov.br", SIGLAS), "Não identificado");
});

test("orgaosDaLista deixa Não identificado por último", () => {
  assert.deepEqual(orgaosDaLista(["SES", "Não identificado", "CBMMS", "SES"]), ["CBMMS", "SES", "Não identificado"]);
});

test("dataCurta formata no fuso de MS", () => {
  assert.equal(dataCurta("2026-08-27T18:49:26+00:00"), "27/08/2026");
  assert.equal(dataCurta(null), null);
});

test("opcoesComContagem mostra quantos itens cada valor tem", () => {
  assert.deepEqual(opcoesComContagem(["SES", "CBMMS", "SES"], ["CBMMS", "SES"]), [
    { valor: "CBMMS", rotulo: "CBMMS (1)" },
    { valor: "SES", rotulo: "SES (2)" },
  ]);
});
