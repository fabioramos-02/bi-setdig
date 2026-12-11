/**
 * Agregações dos bancos (cartas, avaliação, MS Digital). Porta de
 * data-platform/transform/{servicos_cartas,qualidade,msdigital}.py. Funções
 * puras: recebem as linhas do banco e devolvem o formato que as telas já usam.
 *
 * Datas do Postgres chegam como texto ISO com o fuso do banco
 * ("2023-05-15T09:39:26.180236-04:00"), igual ao antigo JSON. Datas do SQL
 * Server chegam como Date.
 */
import type {
  AtualizacaoAno, AtualizacaoDia, CartaRelacao, ContaCriadaDia, ContaPorAno, ContaPorCidade, ContaPorFaixaEtaria,
  ContasResumo, ErroEvolucaoMensal, ErroOrgao, ErroRelacao, ErroResumo, FaixaAcesso, FaixaAcessoPorTipo,
  InventarioCategoria, InventarioOrgao, InventarioResumo, PercepcaoOrgao, PercepcaoResumo, TipoLogin,
} from "../data.ts";

const pct = (parte: number, total: number, casas = 1) => (total ? Number((100 * parte / total).toFixed(casas)) : 0);
// round() do Python arredonda metade para o par; toFixed também erra metades binárias. Diferença só na 2ª casa.

function agruparPor<T>(linhas: T[], chave: (l: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const l of linhas) m.set(chave(l), [...(m.get(chave(l)) ?? []), l]);
  return m;
}

// ---------- Cartas (inventário) ----------

export type LinhaCarta = {
  id: number; titulo: string; slug: string; nome_popular: string | null; ativo: boolean; digital: boolean;
  online: boolean; agendavel: boolean; acesso_externo: boolean; url_externo: string | null; publico: string | null;
  publico_especifico: string[] | null; custo: string | null; tempo_total: number | null; tipo_tempo: string | null;
  destaque: boolean; updated_at: string | null; created_at: string | null; orgao: string; orgao_sigla: string | null;
  setor: string | null; categoria_slug: string | null;
};

const ehDigital = (r: LinhaCarta) => r.digital || r.online;

function contagem(itens: LinhaCarta[]) {
  const ativos = itens.filter((r) => r.ativo);
  const digitais = ativos.filter(ehDigital).length;
  return { total: itens.length, ativos: ativos.length, digitais, percentDigital: pct(digitais, ativos.length) };
}

export function resumoGeral(rows: LinhaCarta[]): InventarioResumo {
  const ativos = rows.filter((r) => r.ativo);
  const digitais = ativos.filter(ehDigital);
  return {
    total: rows.length,
    ativos: ativos.length,
    inativos: rows.length - ativos.length,
    digitais: digitais.length,
    presenciais: ativos.length - digitais.length,
    hibridos: digitais.filter((r) => r.agendavel || r.acesso_externo).length,
    percentDigital: pct(digitais.length, ativos.length),
  } as InventarioResumo;
}

const maiorTotal = <T extends { total: number }>(a: T, b: T) => b.total - a.total;

export function porOrgao(rows: LinhaCarta[]): InventarioOrgao[] {
  return [...agruparPor(rows, (r) => r.orgao)]
    .map(([orgao, itens]) => ({ orgao, orgaoSigla: itens[0].orgao_sigla, ...contagem(itens) }) as InventarioOrgao)
    .sort(maiorTotal);
}

export function porCategoria(rows: LinhaCarta[]): InventarioCategoria[] {
  return [...agruparPor(rows, (r) => r.categoria_slug || "sem-categoria")]
    .map(([categoria, itens]) => ({ categoria, ...contagem(itens) }) as InventarioCategoria)
    .sort(maiorTotal);
}

export function relacao(rows: LinhaCarta[]): CartaRelacao[] {
  return rows.map((r) => ({
    titulo: r.titulo,
    nomePopular: r.nome_popular,
    slug: r.slug,
    orgao: r.orgao,
    orgaoSigla: r.orgao_sigla,
    setor: r.setor,
    categoria: r.categoria_slug,
    publico: r.publico,
    publicoEspecifico: r.publico_especifico ?? [],
    ativo: r.ativo,
    digital: r.digital,
    online: r.online,
    destaque: r.destaque,
    custo: r.custo,
    tempoTotal: r.tempo_total,
    tipoTempo: r.tipo_tempo,
    urlExterno: r.url_externo,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }) as CartaRelacao);
}

export type LinhaHistorico = { orgao: string; orgao_sigla: string | null; servico_id: number; dia: string; acao: string };

export function atualizacoesPorAno(hist: LinhaHistorico[]): AtualizacaoAno[] {
  const anos = new Map<number, { cartas: Set<number>; revisadas: Set<number> }>();
  for (const r of hist) {
    const ano = Number(r.dia.slice(0, 4));
    const a = anos.get(ano) ?? { cartas: new Set(), revisadas: new Set() };
    anos.set(ano, a);
    a.cartas.add(r.servico_id);
    if (r.acao === "Revisão") a.revisadas.add(r.servico_id);
  }
  return [...anos]
    .sort(([a], [b]) => a - b)
    .map(([ano, a]) => ({ ano, cartasAlteradas: a.cartas.size, cartasRevisadas: a.revisadas.size }) as AtualizacaoAno);
}

/** 1 linha por carta e dia (d, s = id da carta, o = órgão, r = 1 se houve revisão). */
export function atualizacoesDiarias(hist: LinhaHistorico[]): AtualizacaoDia[] {
  const dias = new Map<string, AtualizacaoDia>();
  for (const r of hist) {
    const k = `${r.dia}|${r.servico_id}`;
    const x = dias.get(k) ?? { d: r.dia, s: r.servico_id, o: r.orgao_sigla || r.orgao, r: 0 };
    dias.set(k, x);
    if (r.acao === "Revisão") x.r = 1;
  }
  return [...dias.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.s - b.s));
}

// ---------- Avaliação da carta (erros e percepção) ----------

const MAX_TEXTO = 2000; // só protege contra texto absurdamente longo; a tabela já corta na tela

const truncar = (t: string | null) => {
  if (!t) return t;
  const limpo = t.trim();
  return limpo.length <= MAX_TEXTO ? limpo : limpo.slice(0, MAX_TEXTO) + "…";
};

export type LinhaErro = {
  id: number; servico_id: number; titulo_servico: string; slug_servico: string; categoria_slug: string | null;
  orgao_sigla: string; orgao: string; atendido: boolean; conteudo: string | null; resolucao: string | null;
  created_at: string; updated_at: string;
};

/** Aproximação: updated_at - created_at nos atendidos (o banco não tem data de resolução). */
function tempoMedioDias(atendidos: LinhaErro[]): number {
  if (!atendidos.length) return 0;
  const dias = atendidos.map((r) => (Date.parse(r.updated_at) - Date.parse(r.created_at)) / 86_400_000);
  return Number((dias.reduce((a, b) => a + b, 0) / dias.length).toFixed(1));
}

function contagemErros(itens: LinhaErro[]) {
  const atendidos = itens.filter((r) => r.atendido);
  return {
    total: itens.length,
    atendidos: atendidos.length,
    pendentes: itens.length - atendidos.length,
    percentAtendido: pct(atendidos.length, itens.length),
    tempoMedioResolucaoDias: tempoMedioDias(atendidos),
  };
}

export const resumoErros = (rows: LinhaErro[]) => contagemErros(rows) as ErroResumo;

export function errosPorOrgao(rows: LinhaErro[]): ErroOrgao[] {
  return [...agruparPor(rows, (r) => r.orgao_sigla)]
    .map(([sigla, itens]) => ({ orgao: itens[0].orgao, orgaoSigla: sigla, ...contagemErros(itens) }) as ErroOrgao)
    .sort(maiorTotal);
}

export function evolucaoMensal(rows: LinhaErro[]): ErroEvolucaoMensal[] {
  const abertos = new Map<string, number>();
  const resolvidos = new Map<string, number>();
  for (const r of rows) {
    abertos.set(r.created_at.slice(0, 7), (abertos.get(r.created_at.slice(0, 7)) ?? 0) + 1);
    if (r.atendido) resolvidos.set(r.updated_at.slice(0, 7), (resolvidos.get(r.updated_at.slice(0, 7)) ?? 0) + 1);
  }
  return [...new Set([...abertos.keys(), ...resolvidos.keys()])]
    .sort()
    .map((mes) => ({ mes, abertos: abertos.get(mes) ?? 0, resolvidos: resolvidos.get(mes) ?? 0 }));
}

export type LinhaVoto = { avaliacao: number | null; orgao_sigla: string | null; orgao: string | null };
export type LinhaClareza = { avaliacao: boolean; orgao_sigla: string | null; orgao: string | null };

export function resumoPercepcao(votos: LinhaVoto[], clareza: LinhaClareza[]): PercepcaoResumo {
  const notas = votos.map((v) => v.avaliacao).filter((n): n is number => !!n);
  const positivas = clareza.filter((a) => a.avaliacao).length;
  return {
    csatMedia: notas.length ? Number((notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1)) : 0,
    csatDistribuicao: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [String(n), notas.filter((x) => x === n).length])),
    totalVotos: notas.length,
    clarezaPositivaPct: pct(positivas, clareza.length),
    totalAvaliacoesClareza: clareza.length,
  } as PercepcaoResumo;
}

export function percepcaoPorOrgao(votos: LinhaVoto[], clareza: LinhaClareza[]): PercepcaoOrgao[] {
  const siglaNome = new Map<string, string>();
  for (const r of [...votos, ...clareza]) if (r.orgao_sigla && r.orgao) siglaNome.set(r.orgao_sigla, r.orgao);
  return [...siglaNome]
    .map(([sigla, nome]) => ({
      orgao: nome,
      orgaoSigla: sigla,
      ...resumoPercepcao(votos.filter((v) => v.orgao_sigla === sigla), clareza.filter((a) => a.orgao_sigla === sigla)),
    }) as PercepcaoOrgao)
    .sort((a, b) => b.totalVotos - a.totalVotos);
}

export function relacaoErros(rows: LinhaErro[], agora = Date.now()): ErroRelacao[] {
  return rows.map((r) => ({
    id: String(r.id),
    servico: r.titulo_servico,
    slugServico: r.slug_servico,
    orgao: r.orgao,
    orgaoSigla: r.orgao_sigla,
    categoria: r.categoria_slug,
    conteudo: truncar(r.conteudo),
    resolucao: truncar(r.resolucao),
    atendido: r.atendido,
    diasAberto: Math.floor((agora - Date.parse(r.created_at)) / 86_400_000),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }) as ErroRelacao);
}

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

export function contasPorDia(raw: { data: Date | string | null; criadas: number | null; ativas: number | null }[]): ContaCriadaDia[] {
  return raw
    .filter((r) => r.data != null)
    .map((r) => ({
      data: (r.data instanceof Date ? r.data.toISOString() : String(r.data)).slice(0, 10),
      criadas: Number(r.criadas ?? 0),
      ativas: Number(r.ativas ?? 0),
    }));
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
