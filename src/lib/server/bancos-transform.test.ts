import { test } from "node:test";
import assert from "node:assert/strict";
import * as t from "./bancos-transform.ts";

const carta = (o: Partial<t.LinhaCarta>): t.LinhaCarta => ({
  id: 1, titulo: "C", slug: "c", nome_popular: null, ativo: true, digital: false, online: false, agendavel: false,
  acesso_externo: false, url_externo: null, publico: null, publico_especifico: null, custo: null, tempo_total: null,
  tipo_tempo: null, destaque: false, updated_at: null, created_at: null, orgao: "Órgão A", orgao_sigla: "A", setor: null,
  categoria_slug: null, ...o,
});

test("resumo e agrupamento das cartas", () => {
  const rows = [carta({ digital: true, agendavel: true }), carta({ online: true, orgao: "Órgão B" }), carta({}), carta({ ativo: false })];
  assert.deepEqual(t.resumoGeral(rows), { total: 4, ativos: 3, inativos: 1, digitais: 2, presenciais: 1, hibridos: 1, percentDigital: 66.7 });
  assert.deepEqual(t.porOrgao(rows).map((o) => [o.orgao, o.total, o.digitais]), [["Órgão A", 3, 1], ["Órgão B", 1, 1]]);
  assert.equal(t.porCategoria(rows)[0].categoria, "sem-categoria");
});

test("atualizações contam cartas distintas e revisão", () => {
  const h = [
    { orgao: "A", orgao_sigla: null, servico_id: 1, dia: "2026-01-02", acao: "Edição" },
    { orgao: "A", orgao_sigla: null, servico_id: 1, dia: "2026-01-02", acao: "Revisão" },
    { orgao: "A", orgao_sigla: "A", servico_id: 2, dia: "2025-05-01", acao: "Edição" },
  ];
  assert.deepEqual(t.atualizacoesPorAno(h), [{ ano: 2025, cartasAlteradas: 1, cartasRevisadas: 0 }, { ano: 2026, cartasAlteradas: 1, cartasRevisadas: 1 }]);
  assert.deepEqual(t.atualizacoesDiarias(h), [{ d: "2025-05-01", s: 2, o: "A", r: 0 }, { d: "2026-01-02", s: 1, o: "A", r: 1 }]);
});

test("erros: tempo médio só dos atendidos e mês pelo fuso do banco", () => {
  const e = (o: Partial<t.LinhaErro>): t.LinhaErro => ({ id: 1, servico_id: 1, titulo_servico: "S", slug_servico: "s", categoria_slug: null, orgao_sigla: "A", orgao: "A", atendido: false, conteudo: null, resolucao: null, created_at: "2026-01-31T23:00:00-04:00", updated_at: "2026-02-02T23:00:00-04:00", ...o });
  assert.deepEqual(t.resumoErros([e({ atendido: true }), e({})]), { total: 2, atendidos: 1, pendentes: 1, percentAtendido: 50, tempoMedioResolucaoDias: 2 });
  assert.deepEqual(t.evolucaoMensal([e({ atendido: true })]), [{ mes: "2026-01", abertos: 1, resolvidos: 0 }, { mes: "2026-02", abertos: 0, resolvidos: 1 }]);
  assert.equal(t.relacaoErros([e({})], Date.parse("2026-02-03T03:00:00Z"))[0].diasAberto, 2);
});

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
