import { test } from "node:test";
import assert from "node:assert/strict";
import * as t from "./bancos-transform.ts";

test("contas do app: faixas de acesso, tipo de login e cidade", () => {
  const hoje = Date.parse("2026-12-01T00:00:00Z");
  const c = (o: Partial<t.LinhaConta>): t.LinhaConta => ({ ativo: true, ultimoLogin: null, conta_criada_em: new Date("2020-01-01"), contaGovBr: null, dataNascimento: null, cidade_ibge: null, ...o });
  const contas = [c({ ultimoLogin: new Date("2026-11-01"), contaGovBr: true }), c({ ultimoLogin: new Date("2020-01-01T15:00:00Z") }), c({ ultimoLogin: new Date("2021-01-01") })];
  assert.deepEqual(t.faixasDeAcesso(contas, hoje).map((f) => f.quantidade), [1, 0, 0, 1, 1]);
  assert.deepEqual(t.contasPorTipoLogin(contas), [{ tipo: "Gov.BR", quantidade: 1 }, { tipo: "Login Próprio", quantidade: 2 }]);
  assert.deepEqual(t.contasAtivasPorCidade([c({ cidade_ibge: 5002704 }), c({ cidade_ibge: 1 })], { "5002704": "Campo Grande" }), [
    { cidade: "Campo Grande", codigoIbge: "5002704", ativas: 1 },
    { cidade: "Outros municípios / fora de MS", codigoIbge: "", ativas: 1 },
  ]);
  assert.deepEqual(t.contasPorFaixaEtaria([c({ dataNascimento: new Date("2000-12-02") })], new Date(hoje))[1], { faixa: "18-24", quantidade: 0 });
  assert.deepEqual(t.contasPorFaixaEtaria([c({ dataNascimento: new Date("2000-12-02") })], new Date(hoje))[2], { faixa: "25-34", quantidade: 1 });
});
