import fs from "node:fs";
import path from "node:path";
import type { OrgaoCenso } from "./censo";
import type { EtapasCarta } from "./censo-n4";
import type { DadosInventario, Indicacao, MetaInventario, OrgaoInventario, Pendencia, Sistema } from "./inventario-sistemas";
import type { EtpUst, Financeiro, TfsContrato, TfsItem, TfsSprint, TfsStakeholder } from "./tfs";
import type { WidgetPainel } from "./tfs-painel";
import type { OperationalPlan, RankingUfs } from "./plano-iospd";
import type { DadosRede, LoginEds, OrgaoRede, PontoFocal, Presenca, Ptd, SmartPass } from "./rede";
import { formulariosDasCartas } from "./ecossistema";

/**
 * Único ponto de leitura de datasets/ (ver docs/architecture/data-flow.md).
 * fs direto, não import de JSON — evita depender de resolveJsonModule e lê
 * o arquivo publicado pelo data-platform sem cache de build do bundler.
 */
function readDataset<T>(source: string, version: string, dataset: string): T | null {
  const filePath = path.join(process.cwd(), "datasets", source, version, `${dataset}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export type VisitasResumo = {
  date: string;
  visitas: number;
  visitantesUnicos: number;
  acoes: number;
};

export type GA4Overview = {
  newVsReturning: string;
  activeUsers: number;
  sessions: number;
  screenPageViews: number;
};

export function getMatomoVisitasResumo(): VisitasResumo[] | null {
  return readDataset<VisitasResumo[]>("matomo", "v1", "visitas-resumo");
}

export type Plataforma = { operatingSystem: string; activeUsers: number };
export type Servico = { servico: string; acessos: number };
export type EventoFunil = { evento: string; usuarios: number };
export type HorarioGa4 = { hora: string; sessoes: number };

// GA4 v2: breakdown por período fixo (dia/semana/mes/ano), igual ao Matomo —
// o filtro do MS Digital agora recorta os KPIs por período (ver run.py::GA4_PERIODOS
// e ADR-007). BreakdownPorPeriodo/BREAKDOWN_VAZIO definidos abaixo (usados no corpo
// da função, avaliados só na chamada — sem TDZ).
export function getGa4VisaoGeral(): BreakdownPorPeriodo<GA4Overview> {
  return readDataset<BreakdownPorPeriodo<GA4Overview>>("ga4", "v2", "visao-geral") ?? BREAKDOWN_VAZIO;
}
export function getGa4Plataforma(): BreakdownPorPeriodo<Plataforma> {
  return readDataset<BreakdownPorPeriodo<Plataforma>>("ga4", "v2", "plataforma") ?? BREAKDOWN_VAZIO;
}
export function getGa4Servicos(): BreakdownPorPeriodo<Servico> {
  return readDataset<BreakdownPorPeriodo<Servico>>("ga4", "v2", "servicos") ?? BREAKDOWN_VAZIO;
}
export function getGa4Funil(): BreakdownPorPeriodo<EventoFunil> {
  return readDataset<BreakdownPorPeriodo<EventoFunil>>("ga4", "v2", "funil") ?? BREAKDOWN_VAZIO;
}
export function getGa4Horarios(): BreakdownPorPeriodo<HorarioGa4> {
  return readDataset<BreakdownPorPeriodo<HorarioGa4>>("ga4", "v2", "horarios") ?? BREAKDOWN_VAZIO;
}

// --- Eventos de Navegação por Perfil ---
export type CliqueAba = { perfil: string; cliques: number };
export type CliqueServico = { perfil: string; servico: string; cliques: number };
export type NavegacaoPerfilEventos = { cliquesAba: CliqueAba[]; cliquesServico: CliqueServico[] };

export function getMatomoEventosNavegacaoPerfil(): Record<PeriodoFixo, NavegacaoPerfilEventos> {
  return readDataset<Record<PeriodoFixo, NavegacaoPerfilEventos>>("matomo", "v1", "eventos-perfil-navegacao") ?? ({} as Record<PeriodoFixo, NavegacaoPerfilEventos>);
}

/** Cidades onde o app foi aberto (dimension `city` do GA4). Reusa tipo Cidade
 *  ({cidade, visitas}) do ChoroplethMap — "visitas" aqui é usuários ativos.
 *  Complementar ao mapa de cadastros da aba Contas (BD). */
export function getGa4Geografia(): BreakdownPorPeriodo<Cidade> {
  return readDataset<BreakdownPorPeriodo<Cidade>>("ga4", "v2", "geografia") ?? BREAKDOWN_VAZIO;
}

/** Cadência de retorno ao app — DAU/WAU/MAU + cohort D1/D7/D30.
 *  Snapshot (janelas fixas 1/7/28 dias — não reage ao filtro de período). */
export type FrequenciaAcesso = {
  ativosHoje: number;
  ativosSemana: number;
  ativosMes: number;
  totalUsuariosMes: number;
  sessoesMes: number;
  stickinessPct: number;
  fidelidadeSemanaPct: number;
  sessoesPorUsuario: number;
  diasEntreAcessos: number | null;
  cohortSemana: string;
  cohortTamanho: number;
  retencaoD1Pct: number;
  retencaoD7Pct: number;
  retencaoD30Pct: number;
};
export function getGa4FrequenciaAcesso(): FrequenciaAcesso | null {
  const rows = readDataset<FrequenciaAcesso[]>("ga4", "v2", "frequencia-acesso");
  return rows?.[0] ?? null;
}

export type Cidade = { cidade: string; visitas: number };
export type Navegador = { navegador: string; visitas: number };
export type Dispositivo = { dispositivo: string; visitas: number };
export type Horario = { hora: string; visitas: number };
export type Pagina = { url: string; visitas: number };
export type VisitaDiaria = { data: string; visitas: number; visitantesUnicos: number; acoes: number };

/** Ver ADR-007 — breakdowns só reagem aos 4 períodos fixos do radio, não a
 * qualquer intervalo arbitrário (custo de API por período seria proibitivo). */
export type PeriodoFixo = "dia" | "semana" | "mes" | "ano";
export type BreakdownPorPeriodo<T> = Record<PeriodoFixo, T[]>;

const BREAKDOWN_VAZIO: BreakdownPorPeriodo<never> = { dia: [], semana: [], mes: [], ano: [] };

export function getMatomoGeografia(): BreakdownPorPeriodo<Cidade> {
  return readDataset<BreakdownPorPeriodo<Cidade>>("matomo", "v1", "geografia") ?? BREAKDOWN_VAZIO;
}
export function getMatomoNavegadores(): BreakdownPorPeriodo<Navegador> {
  return readDataset<BreakdownPorPeriodo<Navegador>>("matomo", "v1", "navegadores") ?? BREAKDOWN_VAZIO;
}
export function getMatomoDispositivos(): BreakdownPorPeriodo<Dispositivo> {
  return readDataset<BreakdownPorPeriodo<Dispositivo>>("matomo", "v1", "dispositivos") ?? BREAKDOWN_VAZIO;
}
export function getMatomoHorarios(): BreakdownPorPeriodo<Horario> {
  return readDataset<BreakdownPorPeriodo<Horario>>("matomo", "v1", "horarios") ?? BREAKDOWN_VAZIO;
}
export function getMatomoPaginas(): BreakdownPorPeriodo<Pagina> {
  return readDataset<BreakdownPorPeriodo<Pagina>>("matomo", "v1", "paginas-mais-acessadas") ?? BREAKDOWN_VAZIO;
}
export function getMatomoVisitasDiarias(): VisitaDiaria[] {
  return readDataset<VisitaDiaria[]>("matomo", "v1", "visitas-diarias") ?? [];
}

export type TermoBusca = { termo: string; buscas: number };
export function getMatomoBusca(): BreakdownPorPeriodo<TermoBusca> {
  return readDataset<BreakdownPorPeriodo<TermoBusca>>("matomo", "v1", "busca") ?? BREAKDOWN_VAZIO;
}

/** Total de buscas por período ANTES do corte pro top-20 de busca.json —
 * aditivo (ADR-004), `null` até o pipeline publicar (build não quebra: o
 * chamador cai no % calculado sobre a lista truncada, com rótulo honesto). */
export function getMatomoBuscaTotal(): Record<PeriodoFixo, number> | null {
  return readDataset<Record<PeriodoFixo, number>>("matomo", "v1", "busca-total");
}

// --- Censo Digital:  ---
export type PerfilResumo = {
  homeVisitors: number;
  atribuiveis: number;
  proxyRatePct: number;
  usoRealPct: number;
  umACada: number;
  limiarPct: number;
};
export type PerfilDistribuicao = { perfil: string; perfilLabel: string; visitas: number; participacaoPct: number };
export type PerfilServico = {
  servico: string;
  perfil: string;
  perfilLabel: string;
  path: string;
  visitas: number;
  exclusivo: boolean;
};
export type PerfilServicoCard = {
  servico: string;
  orgao: string;
  icone: string;
  path: string;
  visitas: number;
  exclusivo: boolean;
};
export type PerfilFiltroPeriodo = {
  resumo: PerfilResumo;
  distribuicao: PerfilDistribuicao[];
  topServicos: PerfilServico[];
  servicosPorPerfil: Record<string, PerfilServicoCard[]>;
};

const RESUMO_VAZIO: PerfilResumo = {
  homeVisitors: 0,
  atribuiveis: 0,
  proxyRatePct: 0,
  usoRealPct: 0,
  umACada: 0,
  limiarPct: 0,
};
const PERIODO_PERFIL_VAZIO: PerfilFiltroPeriodo = {
  resumo: RESUMO_VAZIO,
  distribuicao: [],
  topServicos: [],
  servicosPorPerfil: {},
};
const PERFIL_VAZIO: Record<PeriodoFixo, PerfilFiltroPeriodo> = {
  dia: PERIODO_PERFIL_VAZIO,
  semana: PERIODO_PERFIL_VAZIO,
  mes: PERIODO_PERFIL_VAZIO,
  ano: PERIODO_PERFIL_VAZIO,
};

export function getMatomoPerfilFiltro(): Record<PeriodoFixo, PerfilFiltroPeriodo> {
  return readDataset<Record<PeriodoFixo, PerfilFiltroPeriodo>>("matomo", "v1", "perfil-filtro") ?? PERFIL_VAZIO;
}

// Serviços REAIS mais acessados do portal (todas as páginas de serviço, não só as
// do filtro de Perfil) — ranqueado por visitas, por período (ADR-007).
// `orgaoSigla` (ADR-012): null quando o path não casou com nenhuma carta do
// inventário no momento em que o pipeline rodou — campo aditivo, sem quebrar v1.
export type ServicoAcessado = { servico: string; orgaoSigla?: string | null; path: string; visitas: number };

export function getMatomoServicosMaisAcessados(): BreakdownPorPeriodo<ServicoAcessado> {
  return readDataset<BreakdownPorPeriodo<ServicoAcessado>>("matomo", "v1", "servicos-mais-acessados") ?? BREAKDOWN_VAZIO;
}

// Demanda real por órgão (visitas às cartas de serviço do inventário) — por
// período (ADR-007, ADR-012).
export type DemandaOrgao = { orgaoSigla: string; orgao: string; visitas: number; pct: number };

export function getMatomoDemandaPorOrgao(): BreakdownPorPeriodo<DemandaOrgao> {
  return readDataset<BreakdownPorPeriodo<DemandaOrgao>>("matomo", "v1", "demanda-por-orgao") ?? BREAKDOWN_VAZIO;
}

// Acessos de TODAS as cartas com visita, por período (ADR-007) — base do
// /servicos no período corrente e quando a busca ao vivo falha (o site
// publicado não alcança o servidor de estatísticas, que só responde na rede interna).
export type AcessoCarta = { slug: string; titulo: string; orgaoSigla: string; setor: string | null; categoria: string; visitas: number };

export function getMatomoAcessosCartas(): BreakdownPorPeriodo<AcessoCarta> {
  return readDataset<BreakdownPorPeriodo<AcessoCarta>>("matomo", "v1", "acessos-cartas") ?? BREAKDOWN_VAZIO;
}

/** Acessos por carta em período FECHADO (01/01 a 21/10/2026), anterior à falha
 * na contagem de visitas — estático de propósito, não reage ao filtro. */
export function getMatomoAcessosAteQueda(): { slug: string; visitas: number }[] {
  return readDataset<{ slug: string; visitas: number }[]>("matomo", "v1", "acessos-cartas-ate-2026-10-21") ?? [];
}

// --- Fluxo de navegação — 2 relatórios leves (não N+1), porta de
// matomo-analytics-dashboard/views/portal/tab4_jornada.py. Breakdown real por
// período (ADR-007). ("Padrão Comportamental" via Transitions foi removido do
// pipeline — endpoint instável, period=ano custava 12 chamadas sequenciais.) ---
export type PaginaEntrada = { pagina: string; entradas: number };
export function getMatomoPortasEntrada(): BreakdownPorPeriodo<PaginaEntrada> {
  return readDataset<BreakdownPorPeriodo<PaginaEntrada>>("matomo", "v1", "portas-entrada") ?? BREAKDOWN_VAZIO;
}

export type DominioSaida = { dominio: string; saidas: number };
export function getMatomoFugaHub(): BreakdownPorPeriodo<DominioSaida> {
  return readDataset<BreakdownPorPeriodo<DominioSaida>>("matomo", "v1", "fuga-hub") ?? BREAKDOWN_VAZIO;
}

// DTO de retorno da rota `/api/analytics/cartas/acessos` — cliques
// EXATOS por carta via Transitions.getTransitionsForAction na URL do portal
// (sessões que passaram pela carta e clicaram no outlink daquele destino).
// Resolve URL compartilhada: cada carta tem slug próprio → Transitions
// devolve só o que originou dela.
export type AcessoBotaoCarta = {
  slug: string;
  titulo: string;
  orgaoSigla: string | null;
  categoria: string | null;
  urlCarta: string;
  urlExterno: string;
  // Cliques no botão "Acessar serviço" — pageMetrics.outlinks filtrado pelo
  // host de urlExterno na resposta Transitions.getTransitionsForAction.
  cliques: number;
  // Acessos à própria página da carta no portal — pageMetrics.pageviews da
  // mesma resposta Transitions (grátis, mesma chamada). Base da conversão.
  // Opcional pra objetos construídos client-side sem chamar Matomo (fallback).
  acessosCarta?: number;
  // % de cidadãos que abriram a carta e clicaram no destino externo.
  // null quando acessosCarta = 0 (divisão indefinida).
  taxaConversaoPct?: number | null;
};

// Total de cidadãos únicos que já acessaram o Portal Único (app_id=36 no
// controlador_prd, tabela authentication_historicologin). Snapshot histórico
// absoluto — NÃO reage ao filtro de período (é 1 número desde o início).
// Publicado por data-platform/run.py::run_portal_unico_db. `null` quando o
// dataset ainda não foi publicado (VPN indisponível na última rodada).
export type PortalUnicoCadastros = { total: number; referencia: string };

export function getPortalUnicoCadastros(): PortalUnicoCadastros | null {
  const dado = readDataset<PortalUnicoCadastros[]>("portal-unico", "v1", "cadastros");
  return dado && dado.length > 0 ? dado[0] : null;
}

// Sistemas integrados ao login único do Portal Único (Gov.BR / SSO).
// COUNT(*) de `oauth2_provider_application` no controlador_prd — mesmo
// padrão histórico absoluto de `PortalUnicoCadastros`. `null` sem VPN.
export type PortalUnicoAplicacoesOauth = { total: number; referencia: string };

export function getPortalUnicoAplicacoesOauth(): PortalUnicoAplicacoesOauth | null {
  const dado = readDataset<PortalUnicoAplicacoesOauth[]>("portal-unico", "v1", "aplicacoes-oauth");
  return dado && dado.length > 0 ? dado[0] : null;
}

// Relação nomeada dos sistemas integrados — nomes dos apps + ambiente
// classificado por heurística de nomenclatura (HOM/HOMOLOGAÇÃO/PREPRODUCAO
// → hom; TESTE → dev; resto → prod). Lista curada manualmente; atualização
// por PR. Complementa o total do dataset `aplicacoes-oauth` (banco).
export type AmbienteAplicacao = "dev" | "hom" | "prod";
export type PortalUnicoAplicacaoRelacao = { titulo: string; ambiente: AmbienteAplicacao };

export function getPortalUnicoAplicacoesRelacao(): PortalUnicoAplicacaoRelacao[] {
  return readDataset<PortalUnicoAplicacaoRelacao[]>("portal-unico", "v1", "aplicacoes-oauth-relacao") ?? [];
}

// Sistemas integrados ao Assinador Gov.BR — apps com callback ativo em
// authentication_assinaturaredirecionamento (banco controlador_prd).
// Publicado por run_portal_unico_db. Dedupe por appId no server.
export type SistemaComAssinador = { appId: number; nome: string; callback: string };

export function getSistemasComAssinador(): SistemaComAssinador[] {
  return readDataset<SistemaComAssinador[]>("portal-unico", "v1", "sistemas-assinador") ?? [];
}

// Formulários digitais no FormFlow — derivados do inventário de cartas (desde
// 10/12/2026): carta ativa cujo `urlExterno` leva a /workspace/formularios/.
// Traz o link da carta e do formulário e acompanha o inventário sozinho. A
// lista curada antiga (datasets/formflow/v1/formularios.json) ficou sem uso.
// Estático por natureza (catálogo), sem recorte de período.
export type FormularioFormFlow = {
  titulo: string;
  orgaoSigla: string;
  linkCarta: string | null;
  linkFormulario: string;
};

export function getFormulariosFormFlow(): FormularioFormFlow[] {
  return formulariosDasCartas(getCartasInventarioRelacao());
}

// --- Catálogo de serviços do app MS Digital (nativo × web) ---
// Fonte: planilha manual, gerada por data-platform/build_catalogo.py. Estático
// (não varia por período) — é a relação de serviços, não métrica de uso.
// `url`: casado contra data-platform/reference/ms_digital_catalogo_urls.py
// (só "web" pode ter; null quando não há match — catálogo incompleto por
// natureza, não indica erro).
export type ServicoCatalogo = { categoria: string; servico: string; tipo: "nativo" | "web"; ativo: boolean; url: string | null };

export function getAppCatalogoServicos(): ServicoCatalogo[] {
  return readDataset<ServicoCatalogo[]>("app", "v1", "catalogo-servicos") ?? [];
}

// Mapa curado categoria → siglas de órgãos responsáveis. Chave = nome exato
// da categoria em catalogo-servicos.json. Categoria ausente = sem chip na UI
// (não é bug — o mapa é seletivo por natureza, cobre só o que tem dono claro).
export type CategoriaOrgaos = Record<string, string[]>;

export function getAppCategoriaOrgaos(): CategoriaOrgaos {
  return readDataset<CategoriaOrgaos>("app", "v1", "categoria-orgaos") ?? {};
}

// --- Cadastro do app MS Digital (SQL Server MS_digital) ---
// Fonte: data-platform/extract/msdigital_db.py. Snapshot (não varia por
// período fixo) — cadastro é estado atual, não série. ponytail: os getters
// abaixo ignoram BreakdownPorPeriodo pelo mesmo motivo de catalogo-servicos.
// Ver docs/msdigital/spec-contas.md e indicadores-inatividade.md.
export type ContasResumo = {
  contasTotal: number;
  contasAtivas: number;
  matriculas: number;
  taxaAtivacaoPct: number;
};
export type ContaPorAno = { ano: number; criadas: number; ativas: number };
export type ContaPorFaixaEtaria = { faixa: string; quantidade: number };
export type ContaPorCidade = { cidade: string; codigoIbge: string; ativas: number };
export type FaixaAcesso = { faixa: string; quantidade: number; percentPct: number };
export type ContaCriadaDia = { data: string; criadas: number; ativas: number };
export type TipoLogin = { tipo: string; quantidade: number };
export type FaixaAcessoPorTipo = {
  faixa: string;
  govbr: number;
  proprio: number;
  total: number;
};

export function getMsdigitalContasResumo(): ContasResumo | null {
  const rows = readDataset<ContasResumo[]>("msdigital-db", "v1", "contas-resumo");
  return rows?.[0] ?? null;
}
export function getMsdigitalContasPorAno(): ContaPorAno[] {
  return readDataset<ContaPorAno[]>("msdigital-db", "v1", "contas-por-ano") ?? [];
}
export function getMsdigitalContasPorFaixaEtaria(): ContaPorFaixaEtaria[] {
  return readDataset<ContaPorFaixaEtaria[]>("msdigital-db", "v1", "contas-por-faixa-etaria") ?? [];
}
export function getMsdigitalContasPorCidade(): ContaPorCidade[] {
  return readDataset<ContaPorCidade[]>("msdigital-db", "v1", "contas-por-cidade") ?? [];
}
export function getMsdigitalFaixasDeAcesso(): FaixaAcesso[] {
  return readDataset<FaixaAcesso[]>("msdigital-db", "v1", "faixas-de-acesso") ?? [];
}
export function getMsdigitalContasCriadasPorDia(): ContaCriadaDia[] {
  return readDataset<ContaCriadaDia[]>("msdigital-db", "v1", "contas-criadas-por-dia") ?? [];
}
export function getMsdigitalTipoLogin(): TipoLogin[] {
  return readDataset<TipoLogin[]>("msdigital-db", "v1", "tipo-login") ?? [];
}
export function getMsdigitalFaixasDeAcessoPorTipo(): FaixaAcessoPorTipo[] {
  return readDataset<FaixaAcessoPorTipo[]>("msdigital-db", "v1", "faixas-de-acesso-por-tipo") ?? [];
}

/** Timestamp ISO da última publicação de um dataset (datasets/catalog.json).
 *  ponytail: catalog.json vive na raiz de datasets/, não em source/version/ */
export function getDatasetUpdatedAt(source: string, dataset: string): string | null {
  const filePath = path.join(process.cwd(), "datasets", "catalog.json");
  if (!fs.existsSync(filePath)) return null;
  const catalog = JSON.parse(fs.readFileSync(filePath, "utf-8")) as {
    source: string;
    dataset: string;
    updatedAt: string;
  }[];
  const entry = catalog.find((e) => e.source === source && e.dataset === dataset);
  return entry?.updatedAt ?? null;
}

// Relação de sites monitorados no Matomo (SitesManager). Estático — a lista
// muda pouco; sem recorte por período (não é métrica). Alimenta o menu "Sites".
export type Site = { idsite: number; nome: string; url: string };

export function getMatomoSites(): Site[] {
  return readDataset<Site[]>("matomo", "v1", "sites") ?? [];
}

// --- Serviços: inventário de cartas (ADR-005) ---
// Inventário estático (cadastro). A DEMANDA (visitas) reage ao período e é
// calculada ao vivo cruzando com o Matomo — ver lib/server/cartas-visitas.ts.
export type InventarioResumo = {
  total: number;
  ativos: number;
  inativos: number;
  digitais: number;
  presenciais: number;
  hibridos: number;
  percentDigital: number;
};
export type InventarioOrgao = {
  orgao: string;
  orgaoSigla: string;
  total: number;
  ativos: number;
  digitais: number;
  percentDigital: number;
};
export type InventarioCategoria = {
  categoria: string;
  total: number;
  ativos: number;
  digitais: number;
  percentDigital: number;
};
export type CartaRelacao = {
  titulo: string;
  nomePopular: string | null;
  slug: string;
  orgao: string;
  orgaoSigla: string;
  /** Nome da unidade/setor do órgão. Só existe após rodar o pipeline com a SQL
   * estendida (VPN) — ausente no dataset antigo. */
  setor?: string | null;
  categoria: string | null;
  publico: string | null;
  publicoEspecifico: string[];
  ativo: boolean;
  digital: boolean;
  online: boolean;
  destaque: boolean;
  custo: string | null;
  tempoTotal: number | null;
  tipoTempo: string | null;
  /** URL do sistema externo que executa o serviço (ex. meudetran.ms.gov.br/...).
   * Vem do banco admin (`gerenciamento_servicos.url_externo`). Base do relatório
   * "Botão Acessar Serviço": cruza com Actions.getOutlinks do Matomo. `null`
   * quando a carta não tem sistema externo cadastrado. */
  urlExterno?: string | null;
  /** Data de cadastro — alimenta "Novos Serviços". Ausente no dataset antigo. */
  createdAt?: string | null;
  updatedAt: string | null;
};

export function getCartasInventarioResumo(): InventarioResumo | null {
  const rows = readDataset<InventarioResumo[]>("cartas", "v1", "inventario-resumo");
  return rows?.[0] ?? null;
}
export function getCartasInventarioPorOrgao(): InventarioOrgao[] {
  return readDataset<InventarioOrgao[]>("cartas", "v1", "inventario-por-orgao") ?? [];
}
export function getCartasInventarioPorCategoria(): InventarioCategoria[] {
  return readDataset<InventarioCategoria[]>("cartas", "v1", "inventario-por-categoria") ?? [];
}
export function getCartasInventarioRelacao(): CartaRelacao[] {
  return readDataset<CartaRelacao[]>("cartas", "v1", "inventario-relacao") ?? [];
}

// Histórico aprovado das cartas ativas (gerenciamento_historicoservico) — só
// cartas alteradas e cartas revisadas distintas. O volume bruto de alterações
// saiu do escopo em 10/11/2026 por confundir o gestor (uma mesma carta mudada
// várias vezes parecia muito trabalho novo).
export type AtualizacaoAno = {
  ano: number;
  cartasAlteradas: number;
  cartasRevisadas: number;
};
/** 1 linha por carta e dia: d = dia, s = id da carta, o = sigla do órgão,
 * r = 1 se houve revisão nesse dia, 0 caso contrário. O front recorta pelo período do filtro.
 * ponytail: ~1 MB para todo o histórico; se passar de 2 MB, agregar por mês. */
export type AtualizacaoDia = { d: string; s: number; o: string; r: number };
export function getCartasAtualizacoesPorAno(): AtualizacaoAno[] {
  return readDataset<AtualizacaoAno[]>("cartas", "v1", "atualizacoes-por-ano") ?? [];
}
export function getCartasAtualizacoesDiarias(): AtualizacaoDia[] {
  return readDataset<AtualizacaoDia[]>("cartas", "v1", "atualizacoes-diarias") ?? [];
}

// --- Avaliação da Carta: erros e percepção do cidadão (ADR-005) ---
// Estado/série histórica (não analytics de acesso ao vivo) — mesma exceção de
// "catálogo/estático por natureza" do inventário de cartas, sem PeriodoProvider.
export type ErroResumo = {
  total: number;
  atendidos: number;
  pendentes: number;
  percentAtendido: number;
  /** Aproximação: updated_at - created_at só nos erros já atendidos — não
   * existe resolved_at dedicado no schema de origem. */
  tempoMedioResolucaoDias: number;
};
export type ErroOrgao = {
  orgao: string;
  orgaoSigla: string;
  total: number;
  atendidos: number;
  pendentes: number;
  percentAtendido: number;
  tempoMedioResolucaoDias: number;
};
export type ErroEvolucaoMensal = {
  mes: string;
  abertos: number;
  resolvidos: number;
};
export type PercepcaoResumo = {
  csatMedia: number;
  csatDistribuicao: Record<"1" | "2" | "3" | "4" | "5", number>;
  totalVotos: number;
  /** % de avaliações em que a descrição da carta (não o serviço em si) foi
   * considerada clara. */
  clarezaPositivaPct: number;
  totalAvaliacoesClareza: number;
};
export type PercepcaoOrgao = PercepcaoResumo & {
  orgao: string;
  orgaoSigla: string;
};

export function getCartasErrosResumo(): ErroResumo | null {
  const rows = readDataset<ErroResumo[]>("cartas", "v1", "erros-resumo");
  return rows?.[0] ?? null;
}
export function getCartasErrosPorOrgao(): ErroOrgao[] {
  return readDataset<ErroOrgao[]>("cartas", "v1", "erros-por-orgao") ?? [];
}
export function getCartasErrosEvolucaoMensal(): ErroEvolucaoMensal[] {
  return readDataset<ErroEvolucaoMensal[]>("cartas", "v1", "erros-evolucao-mensal") ?? [];
}
export function getCartasPercepcaoResumo(): PercepcaoResumo | null {
  const rows = readDataset<PercepcaoResumo[]>("cartas", "v1", "percepcao-resumo");
  return rows?.[0] ?? null;
}
export function getCartasPercepcaoPorOrgao(): PercepcaoOrgao[] {
  return readDataset<PercepcaoOrgao[]>("cartas", "v1", "percepcao-por-orgao") ?? [];
}

// --- Censo de serviços digitais ---
// Estático por natureza: é o retrato autodeclarado por cada órgão numa rodada
// do censo da SGD (data-platform/build_censo.py), não analytics de acesso — por
// isso não tem filtro de período. Tipos/cálculo em lib/censo.ts.
export function getCensoTodos(): OrgaoCenso[] {
  return readDataset<OrgaoCenso[]>("censo", "v2", "censo") ?? [];
}
export function getCensoOrgao(sigla: string): OrgaoCenso | null {
  return getCensoTodos().find((o) => o.orgaoSigla.toLowerCase() === sigla.toLowerCase()) ?? null;
}
/** Etapas publicadas no portal das cartas nível 4 do censo
 * (data-platform/build_etapas_n4.py). Estático pelo mesmo motivo do censo.
 * Vazio = ainda não coletado. Classificação em lib/censo-n4.ts. */
export function getEtapasN4(): EtapasCarta[] {
  return readDataset<EtapasCarta[]>("censo", "v2", "etapas-n4") ?? [];
}

// --- Inventário de sistemas do Estado ---
// Estático por natureza: é a consolidação dos inventários enviados pelos
// órgãos (planilha unificada, data-platform/build_inventario_sistemas.py), não
// analytics de acesso — por isso não tem filtro de período. Tipos/cálculo em
// lib/inventario-sistemas.ts.
export function getInventarioSistemas(): DadosInventario {
  return {
    sistemas: readDataset<Sistema[]>("inventario-sistemas", "v1", "sistemas") ?? [],
    orgaos: readDataset<OrgaoInventario[]>("inventario-sistemas", "v1", "orgaos") ?? [],
    indicacoes: readDataset<Indicacao[]>("inventario-sistemas", "v1", "indicacoes") ?? [],
    pendencias: readDataset<Pendencia[]>("inventario-sistemas", "v1", "pendencias") ?? [],
    meta: readDataset<MetaInventario[]>("inventario-sistemas", "v1", "meta")?.[0] ?? null,
  };
}

export type ErroRelacao = {
  id: string;
  servico: string;
  slugServico: string;
  orgao: string;
  orgaoSigla: string;
  categoria: string | null;
  /** Texto livre digitado pelo cidadão, truncado em 2000 caracteres na origem. */
  conteudo: string | null;
  resolucao: string | null;
  atendido: boolean;
  diasAberto: number;
  createdAt: string;
  updatedAt: string;
};

export function getCartasErrosRelacao(): ErroRelacao[] {
  return readDataset<ErroRelacao[]>("cartas", "v1", "erros-relacao") ?? [];
}

// --- Projeto X-VIA (backlog do TFS) ---
// Sem filtro de período, por natureza: o backlog é o estado de hoje (o que
// está aberto, parado, em produção), não analytics de acesso. Extraído da API
// do TFS por data-platform/extract/tfs.py (ADR-014); contrato, catálogo de UST
// e stakeholders são manuais. Tipos e cálculo em lib/tfs.ts.
export function getTfsItens(): TfsItem[] {
  return readDataset<TfsItem[]>("tfs", "v1", "itens") ?? [];
}
export function getTfsSprints(): TfsSprint[] {
  return readDataset<TfsSprint[]>("tfs", "v1", "sprints") ?? [];
}
export function getTfsStakeholders(): TfsStakeholder[] {
  return readDataset<TfsStakeholder[]>("tfs", "v1", "stakeholders") ?? [];
}
export function getTfsContrato(): TfsContrato | null {
  return readDataset<TfsContrato>("tfs", "v1", "contrato");
}
export function getTfsEtpUst(): EtpUst | null {
  return readDataset<EtpUst>("tfs", "v1", "etp-ust");
}
/** OS → medição → NF → pagamento (manual, só X-VIA). Ausente = tudo "Não informado". */
export function getTfsFinanceiro(): Financeiro | null {
  return readDataset<Financeiro>("tfs", "v1", "financeiro");
}
/** Cards e gráficos do dashboard do time no TFS, recalculados pela consulta de
 * cada um. Vazio = ainda não extraído. Leitura em lib/tfs-painel.ts. */
export function getTfsPainelTime(): WidgetPainel[] {
  return readDataset<WidgetPainel[]>("tfs", "v1", "painel-time") ?? [];
}

// --- Plano de Ações IOSPD 2027 (antes no site plano-iospd-2027-ms) ---
export function getPlanoIospd(): OperationalPlan | null {
  return readDataset<OperationalPlan>("plano-iospd", "v1", "operational-plan");
}
export function getRankingUfs(): RankingUfs | null {
  return readDataset<RankingUfs>("plano-iospd", "v1", "ranking-ufs");
}

// --- Rede de Transformação Digital (data-platform/build_rede.py + smartpass exportar-bi) ---
export function getRede(): DadosRede {
  const inv = readDataset<{ sigla: string; enviouInventario: boolean }[]>("inventario-sistemas", "v1", "orgaos") ?? [];
  const censo = readDataset<{ orgaoSigla: string; cartas: unknown[] }[]>("censo", "v2", "censo") ?? [];
  return {
    orgaos: readDataset<OrgaoRede[]>("rede", "v1", "orgaos") ?? [],
    pontosFocais: readDataset<PontoFocal[]>("rede", "v1", "pontos-focais") ?? [],
    presencas: readDataset<Presenca[]>("rede", "v1", "presencas") ?? [],
    ptd: readDataset<Ptd[]>("rede", "v1", "ptd") ?? [],
    smartpass: readDataset<SmartPass>("smartpass", "v1", "integracoes"),
    loginEds: readDataset<LoginEds[]>("rede", "v1", "login-eds") ?? [],
    inventario: inv.filter((o) => o.enviouInventario).map((o) => o.sigla),
    censo: censo.filter((o) => o.cartas.length > 0).map((o) => o.orgaoSigla),
    atualizadoEm: getDatasetUpdatedAt("rede", "pontos-focais"),
  };
}
