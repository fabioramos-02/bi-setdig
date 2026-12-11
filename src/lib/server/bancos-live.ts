/**
 * Bancos da rede do Governo, consultados ao vivo (só respondem na rede da SETDIG).
 * Porta de data-platform/extract/{cartas,qualidade,msdigital_db,portal_unico_db}.py.
 * Server-only. Cada consulta fica 15 min no cache em memória; nada vai para disco.
 *
 * Variáveis: CARTAS_HOST/PORT/USER/PASSWORD/BANCO (Postgres das cartas),
 * CONTROLADOR_* + BANCO_CONTROLADOR (Portal Único; cai nos das cartas) e
 * MSDIGITAL_* (SQL Server do app). Sem nome genérico: PORT e USER já existem no
 * servidor (PORT do próprio Next, USER do Linux) e apontariam para o lugar errado.
 */
import { Pool, types, type PoolConfig } from "pg";
import mssql from "mssql";
import ibgeMs from "../../../data-platform/reference/ibge_ms.json";
import { emCache } from "./cache";
import * as t from "./bancos-transform";

const env = (...nomes: string[]) => nomes.map((n) => process.env[n]).find(Boolean);

// Data/hora do Postgres em texto ISO com o fuso do banco, como o JSON antigo publicava.
const isoPg = (v: string) => v.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00");
const TIPOS_DATA = new Set([1114, 1184]); // timestamp, timestamptz

function pool(config: PoolConfig): Pool {
  return new Pool({
    ...config,
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    types: {
      getTypeParser: ((oid: number, formato?: "text") => (TIPOS_DATA.has(oid) ? isoPg : oid === 1082 ? String : types.getTypeParser(oid, formato))) as typeof types.getTypeParser,
    },
  });
}

let pgCartas: Pool | undefined;
let pgControlador: Pool | undefined;

const baseCartas = () => ({
  host: env("CARTAS_HOST") ?? "localhost",
  port: Number(env("CARTAS_PORT") ?? 5432),
  user: env("CARTAS_USER"),
  password: env("CARTAS_PASSWORD"),
});

async function consultaPg<T>(banco: "cartas" | "controlador", sql: string, params: unknown[] = []): Promise<T[]> {
  if (banco === "cartas") pgCartas ??= pool({ ...baseCartas(), database: env("CARTAS_BANCO") ?? "postgres" });
  else {
    const b = baseCartas();
    pgControlador ??= pool({
      host: env("CONTROLADOR_HOST") ?? b.host,
      port: Number(env("CONTROLADOR_PORT") ?? b.port),
      user: env("CONTROLADOR_USER") ?? b.user,
      password: env("CONTROLADOR_PASSWORD") ?? b.password,
      database: env("BANCO_CONTROLADOR") ?? "controlador_prd",
    });
  }
  const { rows } = await (banco === "cartas" ? pgCartas! : pgControlador!).query(sql, params);
  return rows as T[];
}

let msPool: Promise<mssql.ConnectionPool> | undefined;

async function consultaMs<T>(sql: string): Promise<T[]> {
  const [server, user, password] = [env("MSDIGITAL_HOST"), env("MSDIGITAL_USER"), env("MSDIGITAL_PASSWORD")];
  if (!server || !user || !password) throw new Error("MSDIGITAL_HOST/USER/PASSWORD não definidos");
  msPool ??= new mssql.ConnectionPool({
    server, user, password,
    port: Number(env("MSDIGITAL_PORT") ?? 1433),
    database: env("MSDIGITAL_BANCO") ?? "MS_digital",
    connectionTimeout: 15_000,
    requestTimeout: 60_000,
    options: { encrypt: false, trustServerCertificate: true },
  })
    .connect()
    .catch((e) => {
      msPool = undefined; // tenta conectar de novo na próxima visita
      throw e;
    });
  return (await (await msPool).request().query<T>(sql)).recordset;
}

// ---------- Cartas de serviço ----------

const INVENTARIO_SQL = `
  SELECT s.id, s.titulo, s.slug, s.nome_popular, s.ativo, s.digital, s.online,
         s.agendavel, s.acesso_externo, s.url_externo, s.publico,
         s.publico_especifico, s.custo, s.tempo_total, s.tipo_tempo,
         s.destaque, s.updated_at, s.created_at,
         o.nome AS orgao, o.sigla AS orgao_sigla, st.nome AS setor,
         t.slug AS categoria_slug
  FROM gerenciamento_servicos s
  JOIN gerenciamento_setor st ON s.setor_id = st.id
  JOIN gerenciamento_orgaos o ON st.orgao_id = o.id
  LEFT JOIN gerenciamento_temas t ON s.tema_id = t.id`;

// Só ações aprovadas em cartas ativas: pendentes e recusadas não chegaram ao Portal.
const HISTORICO_SQL = `
  SELECT o.nome AS orgao, o.sigla AS orgao_sigla, h.servico_id,
         h.created_at::date AS dia, h.acao
  FROM gerenciamento_historicoservico h
  JOIN gerenciamento_servicos s ON s.id = h.servico_id
  JOIN gerenciamento_setor st ON s.setor_id = st.id
  JOIN gerenciamento_orgaos o ON st.orgao_id = o.id
  WHERE h.aprovado AND s.ativo AND s.titulo IS NOT NULL
  GROUP BY 1, 2, 3, 4, 5`;

export function inventarioCartas() {
  return emCache("db-cartas", async () => {
    const [rows, hist] = await Promise.all([
      consultaPg<t.LinhaCarta>("cartas", INVENTARIO_SQL),
      consultaPg<t.LinhaHistorico>("cartas", HISTORICO_SQL),
    ]);
    return {
      resumo: t.resumoGeral(rows),
      porOrgao: t.porOrgao(rows),
      porCategoria: t.porCategoria(rows),
      relacao: t.relacao(rows),
      atualizacoesPorAno: t.atualizacoesPorAno(hist),
      atualizacoesDiarias: t.atualizacoesDiarias(hist),
      consultadoEm: new Date().toISOString(),
    };
  });
}

/** Relação das cartas (para cruzar com os acessos do portal). */
export const relacaoCartas = () => inventarioCartas().then((i) => i.relacao);

/** Idem, vazia se o banco não respondeu: os acessos aparecem, só sem o nome da carta. */
export const relacaoCartasOuVazia = () =>
  relacaoCartas().catch((exc) => {
    console.error("[bancos] cartas indisponíveis:", exc);
    return [];
  });

// ---------- Avaliação da carta ----------

const JOIN_ORGAO = `
  JOIN gerenciamento_setor st ON s.setor_id = st.id
  JOIN gerenciamento_orgaos o ON st.orgao_id = o.id`;

// ip e quem reportou/corrigiu ficam de fora: dado pessoal.
const ERROS_SQL = `
  SELECT e.id, e.servico_id, s.titulo AS titulo_servico, s.slug AS slug_servico,
         t.slug AS categoria_slug, o.sigla AS orgao_sigla, o.nome AS orgao,
         e.atendido, e.conteudo, e.resolucao, e.created_at, e.updated_at
  FROM gerenciamento_servicoserros e
  JOIN gerenciamento_servicos s ON e.servico_id = s.id ${JOIN_ORGAO}
  LEFT JOIN gerenciamento_temas t ON s.tema_id = t.id`;
const VOTOS_SQL = `
  SELECT v.avaliacao, o.sigla AS orgao_sigla, o.nome AS orgao
  FROM gerenciamento_votosservicos v
  JOIN gerenciamento_servicos s ON v.servicos_id = s.id ${JOIN_ORGAO}`;
const CLAREZA_SQL = `
  SELECT a.avaliacao, o.sigla AS orgao_sigla, o.nome AS orgao
  FROM gerenciamento_avaliacaoinformacaoservicos a
  JOIN gerenciamento_servicos s ON a.servico_id = s.id ${JOIN_ORGAO}`;

export function avaliacaoCartas() {
  return emCache("db-avaliacao", async () => {
    const [erros, votos, clareza] = await Promise.all([
      consultaPg<t.LinhaErro>("cartas", ERROS_SQL),
      consultaPg<t.LinhaVoto>("cartas", VOTOS_SQL),
      consultaPg<t.LinhaClareza>("cartas", CLAREZA_SQL),
    ]);
    return {
      errosResumo: t.resumoErros(erros),
      errosPorOrgao: t.errosPorOrgao(erros),
      errosEvolucaoMensal: t.evolucaoMensal(erros),
      errosRelacao: t.relacaoErros(erros),
      percepcaoResumo: t.resumoPercepcao(votos, clareza),
      percepcaoPorOrgao: t.percepcaoPorOrgao(votos, clareza),
    };
  });
}

/** Órgãos com erro reportado, para o filtro do menu. Vazio se o banco não respondeu. */
export async function orgaosComErroOuVazio() {
  try {
    return (await avaliacaoCartas()).errosPorOrgao;
  } catch (exc) {
    console.error("[bancos] avaliação indisponível:", exc);
    return [];
  }
}

// ---------- MS Digital (contas do app) ----------

const CONTAS_SQL = `
  SELECT c.ativo, c.ultimoLogin, c.createdAt AS conta_criada_em, c.contaGovBr,
         u.dataNascimento, e.cidade AS cidade_ibge
  FROM dbo.Conta c
  LEFT JOIN dbo.Usuario u ON u.conta = c.cpf
  LEFT JOIN dbo.Endereco e ON e.cpf = c.cpf`;
const CONTAS_POR_DIA_SQL = `
  SELECT CAST(createdAt AS DATE) AS data, COUNT(*) AS criadas,
         SUM(CASE WHEN ativo = 1 THEN 1 ELSE 0 END) AS ativas
  FROM dbo.Conta
  WHERE createdAt IS NOT NULL
  GROUP BY CAST(createdAt AS DATE)
  ORDER BY CAST(createdAt AS DATE)`;

export function contasMsDigital() {
  return emCache("db-msdigital", async () => {
    // ~370 mil linhas; só as colunas usadas nas contas (o CPF não sai do banco).
    const [contas, porDia, [{ total }]] = await Promise.all([
      consultaMs<t.LinhaConta>(CONTAS_SQL),
      consultaMs<Parameters<typeof t.contasPorDia>[0][number]>(CONTAS_POR_DIA_SQL),
      consultaMs<{ total: number }>("SELECT COUNT(*) AS total FROM dbo.CarteiraFuncional"),
    ]);
    return {
      resumo: t.resumoContas(contas, Number(total)),
      porAno: t.contasPorAno(contas),
      porFaixaEtaria: t.contasPorFaixaEtaria(contas),
      porCidade: t.contasAtivasPorCidade(contas, ibgeMs as Record<string, string>),
      faixasDeAcesso: t.faixasDeAcesso(contas),
      criadasPorDia: t.contasPorDia(porDia),
      tipoLogin: t.contasPorTipoLogin(contas),
      faixasDeAcessoPorTipo: t.faixasDeAcessoPorTipo(contas),
      consultadoEm: new Date().toISOString(),
    };
  });
}

// ---------- Portal Único (login) ----------

const APP_ID_PORTAL_UNICO = 36;

export function portalUnicoBanco() {
  return emCache("db-portal-unico", async () => {
    const referencia = new Date().toISOString();
    const [[usuarios], [apps], assinador] = await Promise.all([
      // 1 linha por login: usuários distintos = quem já entrou ao menos uma vez.
      consultaPg<{ total: string }>("controlador", "SELECT count(distinct user_id) AS total FROM public.authentication_historicologin WHERE app_id = $1", [APP_ID_PORTAL_UNICO]),
      consultaPg<{ total: string }>("controlador", "SELECT count(*) AS total FROM public.oauth2_provider_application"),
      consultaPg<{ id: number; name: string; redirect_to: string }>(
        "controlador",
        `SELECT a.id, a.name, r.redirect_to
         FROM public.oauth2_provider_application a
         JOIN public.authentication_assinaturaredirecionamento r ON r.app_id = a.id
         WHERE r.ativo = true
         ORDER BY a.name`,
      ),
    ]);
    const vistos = new Set<number>();
    const sistemasAssinador = assinador.flatMap((r) => {
      if (vistos.has(r.id)) return []; // o mesmo sistema pode ter vários endereços de retorno
      vistos.add(r.id);
      return [{ appId: Number(r.id), nome: r.name, callback: r.redirect_to }];
    });
    return {
      cadastros: { total: Number(usuarios?.total ?? 0), referencia },
      aplicacoesOauth: { total: Number(apps?.total ?? 0), referencia },
      sistemasAssinador,
    };
  });
}
