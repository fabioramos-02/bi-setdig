/**
 * Agregações das contas do MS Digital. Porta de data-platform/transform/msdigital.py.
 * Funções puras: recebem as linhas do banco (datas do SQL Server chegam como Date)
 * e devolvem o formato que as telas já usam.
 */
import type {
  ContaPorAno, ContaPorCidade, ContaPorFaixaEtaria, ContasResumo, FaixaAcesso, FaixaAcessoPorTipo, TipoLogin,
} from "../data.ts";

const pct = (parte: number, total: number, casas = 1) => (total ? Number((100 * parte / total).toFixed(casas)) : 0);
// round() do Python arredonda metade para o par; toFixed também erra metades binárias. Diferença só na 2ª casa.

// ---------- MS Digital (contas do app) ----------

export type LinhaConta = {
  cpf?: string; ativo: boolean | null; ultimoLogin: Date | null; conta_criada_em: Date | null; contaGovBr: boolean | null;
  dataNascimento: Date | null; cidade_ibge: string | number | null;
};

const FAIXAS: [string, number, number][] = [
  ["0-17", 0, 17], ["18-24", 18, 24], ["25-34", 25, 34], ["35-44", 35, 44], ["45-54", 45, 54], ["55-64", 55, 64], ["65+", 65, 200],
];
const FAIXA_SEM_INFO = "Não informado";

function idade(nasc: Date | null, hoje: Date): number | null {
  if (!nasc || Number.isNaN(nasc.getTime())) return null;
  const antesDoAniversario = hoje.getUTCMonth() * 100 + hoje.getUTCDate() < nasc.getUTCMonth() * 100 + nasc.getUTCDate();
  const anos = hoje.getUTCFullYear() - nasc.getUTCFullYear() - (antesDoAniversario ? 1 : 0);
  return anos < 0 || anos > 130 ? null : anos;
}

export function resumoContas(contas: LinhaConta[], matriculas: number): ContasResumo {
  const ativas = contas.filter((c) => c.ativo).length;
  return { contasTotal: contas.length, contasAtivas: ativas, matriculas, taxaAtivacaoPct: pct(ativas, contas.length, 2) } as ContasResumo;
}

export function contasPorAno(contas: LinhaConta[]): ContaPorAno[] {
  const porAno = new Map<number, { criadas: number; ativas: number }>();
  for (const c of contas) {
    if (!c.conta_criada_em) continue;
    const ano = c.conta_criada_em.getUTCFullYear();
    const d = porAno.get(ano) ?? { criadas: 0, ativas: 0 };
    porAno.set(ano, d);
    d.criadas += 1;
    if (c.ativo) d.ativas += 1;
  }
  if (!porAno.size) return [];
  const anos = [...porAno.keys()];
  const saida: ContaPorAno[] = [];
  for (let a = Math.min(...anos); a <= Math.max(...anos); a++) saida.push({ ano: a, criadas: porAno.get(a)?.criadas ?? 0, ativas: porAno.get(a)?.ativas ?? 0 });
  return saida;
}

export function contasPorFaixaEtaria(contas: LinhaConta[], hoje = new Date()): ContaPorFaixaEtaria[] {
  const ordem = [...FAIXAS.map(([n]) => n), FAIXA_SEM_INFO];
  const qtd = new Map(ordem.map((n) => [n, 0]));
  for (const c of contas) {
    const i = idade(c.dataNascimento, hoje);
    const faixa = i == null ? FAIXA_SEM_INFO : (FAIXAS.find(([, mn, mx]) => mn <= i && i <= mx)?.[0] ?? FAIXA_SEM_INFO);
    qtd.set(faixa, (qtd.get(faixa) ?? 0) + 1);
  }
  return ordem.map((faixa) => ({ faixa, quantidade: qtd.get(faixa) ?? 0 }));
}

/** Ativas por município de MS; o resto vira "Outros municípios / fora de MS". */
export function contasAtivasPorCidade(contas: LinhaConta[], ibgeMs: Record<string, string>): ContaPorCidade[] {
  const porNome = new Map<string, { cod: string; qtd: number }>();
  let foraMs = 0;
  for (const c of contas) {
    if (!c.ativo || c.cidade_ibge == null) continue;
    const nome = ibgeMs[String(c.cidade_ibge)];
    if (!nome) {
      foraMs += 1;
      continue;
    }
    const atual = porNome.get(nome) ?? { cod: String(c.cidade_ibge), qtd: 0 };
    porNome.set(nome, { ...atual, qtd: atual.qtd + 1 });
  }
  const linhas = [...porNome].map(([cidade, { cod, qtd }]) => ({ cidade, codigoIbge: cod, ativas: qtd })).sort((a, b) => b.ativas - a.ativas);
  if (foraMs) linhas.push({ cidade: "Outros municípios / fora de MS", codigoIbge: "", ativas: foraMs });
  return linhas;
}

const FAIXAS_ACESSO = ["Nos últimos 6 meses", "Entre 6 meses e 2 anos", "Entre 2 e 4 anos", "Mais de 4 anos", "Uma vez apenas"];

/** "Uma vez apenas" é aproximação: nunca entrou, ou só entrou no dia do cadastro (o banco não conta logins). */
function faixaDaConta(c: LinhaConta, hoje: number): string {
  const ul = c.ultimoLogin;
  const criada = c.conta_criada_em;
  const mesmoDia = ul && criada && ul.toISOString().slice(0, 10) === criada.toISOString().slice(0, 10);
  if (!ul || mesmoDia) return "Uma vez apenas";
  const dias = (hoje - ul.getTime()) / 86_400_000;
  if (dias < 182) return "Nos últimos 6 meses";
  if (dias < 730) return "Entre 6 meses e 2 anos";
  if (dias < 1461) return "Entre 2 e 4 anos";
  return "Mais de 4 anos";
}

export function faixasDeAcesso(contas: LinhaConta[], hoje = Date.now()): FaixaAcesso[] {
  const qtd = new Map(FAIXAS_ACESSO.map((f) => [f, 0]));
  for (const c of contas) qtd.set(faixaDaConta(c, hoje), (qtd.get(faixaDaConta(c, hoje)) ?? 0) + 1);
  return FAIXAS_ACESSO.map((faixa) => ({ faixa, quantidade: qtd.get(faixa) ?? 0, percentPct: pct(qtd.get(faixa) ?? 0, contas.length) }));
}

/** contaGovBr nulo = conta antiga de login próprio (confirmado pelo time do app). */
export function contasPorTipoLogin(contas: LinhaConta[]): TipoLogin[] {
  const govbr = contas.filter((c) => c.contaGovBr).length;
  return [
    { tipo: "Gov.BR", quantidade: govbr },
    { tipo: "Login Próprio", quantidade: contas.length - govbr },
  ];
}

export function faixasDeAcessoPorTipo(contas: LinhaConta[], hoje = Date.now()): FaixaAcessoPorTipo[] {
  const qtd = new Map(FAIXAS_ACESSO.map((f) => [f, { govbr: 0, proprio: 0 }]));
  for (const c of contas) qtd.get(faixaDaConta(c, hoje))![c.contaGovBr ? "govbr" : "proprio"] += 1;
  return FAIXAS_ACESSO.map((faixa) => {
    const { govbr, proprio } = qtd.get(faixa)!;
    return { faixa, govbr, proprio, total: govbr + proprio };
  });
}
