import { test } from "node:test";
import assert from "node:assert/strict";
import { chave, diasAte, faixaDe, kpisRede, marcosPorOrgao, situacaoSmartPass, type DadosRede, type PontoFocal, type SistemaSmartPass } from "./rede.ts";

const pf = (orgaoSigla: string, p: Partial<PontoFocal> = {}): PontoFocal => ({
  orgaoSigla, papel: "titular", nome: "Ana", email: null, noGrupo: true, publicadoDO: true, ...p,
});

const nao = { status: "nao_solicitado", desde: null };
const mad: SistemaSmartPass = { orgao: "setdig", orgaoNome: null, sistema: "mad", nome: "MAD",
  ambientes: { local: { status: "disponivel", desde: null }, des: nao, hom: { status: "em_homologacao", desde: null }, prod: nao } };

function dados(p: Partial<DadosRede> = {}): DadosRede {
  return {
    orgaos: [
      { sigla: "CGE", rotulo: "CGE", nome: "Controladoria", empresaPublica: false, grafias: ["CGE", "CGEMS"] },
      { sigla: "SEGOV", rotulo: "SEGOV", nome: "Governo", empresaPublica: false, grafias: ["SEGOV", "SETDIG"] },
      { sigla: "MSGAS", rotulo: "MSGÁS", nome: "Gás", empresaPublica: true, grafias: ["MSGAS"] },
    ],
    pontosFocais: [], presencas: [], ptd: [], smartpass: null, loginEds: [], inventario: [], censo: [], atualizadoEm: null, ...p,
  };
}

test("chave igual à do Python", () => {
  assert.equal(chave("CGE-MS"), "CGEMS");
  assert.equal(chave("MSGÁS"), "MSGAS");
});

test("cruza inventário, censo, EDS e SmartPass pelas grafias", () => {
  const d = dados({
    inventario: ["CGE-MS"],
    censo: ["CGE"],
    loginEds: [{ orgao: "CGE", orgaoSigla: "CGE", sistema: "X", fonte: "" }, { orgao: "SEGOV", orgaoSigla: "SEGOV", sistema: "Y", fonte: "" }],
    smartpass: { geradoEm: "", rotulos: {}, sistemas: [mad] },
  });
  const m = Object.fromEntries(marcosPorOrgao(d).map((x) => [x.orgao.sigla, x]));
  assert.equal(m.CGE.inventario, true);
  assert.equal(m.CGE.censo, true);
  assert.equal(m.CGE.login, "eds");
  assert.equal(m.SEGOV.login, "smartpass"); // SmartPass manda sobre a EDS
  assert.equal(m.SEGOV.estados.login, "andamento");
  assert.equal(m.MSGAS.login, "nenhum");
});

test("marco sem informação não vira falta", () => {
  const cge = marcosPorOrgao(dados({ pontosFocais: [pf("CGE")], inventario: ["CGE"], censo: ["CGE"],
    loginEds: [{ orgao: "CGE", orgaoSigla: "CGE", sistema: "X", fonte: "" }] })).find((x) => x.orgao.sigla === "CGE")!;
  assert.equal(cge.estados.encontros, "sem_info");
  assert.equal(cge.estados.ptd, "sem_info");
  assert.equal(cge.faixa, "completo");
});

test("faixa pelo número de marcos que faltam", () => {
  const base = { pontoFocal: "feito", diarioOficial: "feito", encontros: "sem_info", inventario: "feito", censo: "feito", login: "feito", ptd: "sem_info" } as const;
  assert.equal(faixaDe({ ...base }), "completo");
  assert.equal(faixaDe({ ...base, login: "falta", censo: "falta" }), "andamento");
  assert.equal(faixaDe({ ...base, login: "falta", censo: "falta", inventario: "falta" }), "atencao");
});

test("empresa pública fica no fim e fora do total", () => {
  const d = dados({ pontosFocais: [pf("CGE"), pf("MSGAS")], ptd: [{ orgaoSigla: "CGE", situacao: "em_elaboracao", data: null, link: null }] });
  const marcos = marcosPorOrgao(d);
  assert.equal(marcos[marcos.length - 1].orgao.sigla, "MSGAS");
  const k = kpisRede(marcos, d);
  assert.equal(k.total, 2);
  assert.equal(k.comPontoFocal, 1);
  assert.equal(k.ptdIniciado, 1);
});

test("situação do SmartPass pelo ambiente mais avançado", () => {
  assert.equal(situacaoSmartPass(mad, { em_homologacao: "Em homologação" }), "Homologação: em homologação");
});

test("dias até a pactuação", () => {
  assert.equal(diasAte("2027-03-10", new Date(2026, 11, 9)), 91);
});
