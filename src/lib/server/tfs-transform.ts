/**
 * Backlog do TFS (projeto XVIA) -> linhas prontas para a página Projeto X-VIA.
 * Porta de data-platform/transform/tfs.py. Funções puras: recebem o que o
 * tfs-client devolve e os catálogos de UST. Regras combinadas com a SGD em
 * 26/10/2026 e frente pelo contrato (ADR-017).
 */
import type { Frente, TfsItem, TfsSprint, TipoEntrega } from "../tfs.ts";
import type { WidgetPainel } from "../tfs-painel.ts";

type Campos = Record<string, unknown>;
export type WorkItemBruto = { id: number; fields?: Campos };
export type Relacao = { rel?: string; url?: string };
export type CatalogoUst = {
  contrato?: string;
  data?: { descricaoAtividade?: string; complexidades: { id: number | string; valorUst: number }[] }[];
};

// Coluna do board -> tipo de entrega do relatório. Só PBI e Bug têm coluna; Task herda do PBI pai.
const TIPO_ENTREGA: Record<string, TipoEntrega> = {
  "Área de Negócios": "Negócio",
  "Aguardando Validação do Órgão": "Órgão",
  "Em Desenvolvimento": "Desenvolvimento X-VIA",
  "Em Homologação": "Desenvolvimento X-VIA",
  "Em Produção": "Desenvolvimento X-VIA",
} as Record<string, TipoEntrega>;
const COLUNAS_PENDENCIA = new Set(["Aguardando decisão", "Impedido"]);
const TAG_DEPENDENCIA = "Dependência";
const PREFIXO = /^\[([^\]]+)\]\s*-?\s*(\S*)/;
// Sigla usada no título da Feature -> sigla da nota do órgão no vault.
const ALIAS_ORGAO: Record<string, string> = { SED: "SEDMS", CGE: "CGEMS", ENTRETENIMENTO: "FERTELEDUCATIVAMS" };

// A X-VIA não preenche a atividade UST do TFS: escreve o código do catálogo dela
// na descrição ("Catálogo DOC.07 - …"). Faixa vem como "NEG.03/04/05".
const CODIGO_CATALOGO = /Cat[aá]logo\s+([A-Z]+\.\d+(?:\/\d+)*)/;
const CODIGO_ATIVIDADE = /^([A-Z]+\.\d+)/;

export function codigoCatalogo(descricao: string | null | undefined): string | null {
  return CODIGO_CATALOGO.exec(descricao ?? "")?.[1] ?? null;
}

/** "SES: Secretaria de Estado de Saúde…" ou "CGE MS: …" -> SES, CGEMS (sigla sem espaço, como no vault). */
export function siglaDoCampo(valor: unknown): string | null {
  const sigla = String(valor ?? "").split(":")[0].trim().toUpperCase().replaceAll(" ", "");
  return ({ "FERTEL-REDEEDUCATIVAMS": "FERTELEDUCATIVAMS" } as Record<string, string>)[sigla] ?? (sigla || null);
}

const EPICO_SGD = 1333593; // "[SGD] - Documentação PGD-MS" (congelado)
const AREA_UST = "XVIA\\Customização UST"; // área que a X-VIA fatura (mesma de tfs.ts)
const NAO_IDENTIFICADO = "Não identificado";

const naArea = (area: string, raiz: string) => area === raiz || area.startsWith(raiz + "\\");

export function ehContratoXvia(contrato: string | null | undefined): boolean {
  return (contrato ?? "").toLowerCase().replaceAll("-", "").includes("xvia");
}

/** X-VIA, SGD ou Não identificado (ADR-017). Task: o contrato gravado nela decide;
 * sem contrato, só a área faturada conta como X-VIA. Nunca pelo responsável. */
export function frente(area: string, tipo = "", titulo = "", empresa: string | null = null, epicoId: number | null = null): Frente {
  const sgd = naArea(area, "XVIA\\SGD") || (titulo ?? "").startsWith("[SGD]") || epicoId === EPICO_SGD;
  if (tipo !== "Task") return sgd ? "SGD" : "X-VIA";
  if (empresa) return ehContratoXvia(empresa) ? "X-VIA" : "SGD";
  if (naArea(area, AREA_UST)) return "X-VIA";
  return (sgd ? "SGD" : NAO_IDENTIFICADO) as Frente;
}

/** `[SES] - Saúde` -> SES; `[SS] IMASUL` -> IMASUL; `[Portal] …` -> null. */
export function orgaoDaFeature(titulo: string, siglas: Set<string>): string | null {
  const m = PREFIXO.exec(titulo ?? "");
  if (!m) return null;
  for (const candidato of [m[1], m[2]]) {
    let sigla = candidato.trim().toUpperCase();
    sigla = ALIAS_ORGAO[sigla] ?? sigla;
    if (siglas.has(sigla)) return sigla;
  }
  return null;
}

/** {id da complexidade: valorUst} — LancamentoAtividadeID aponta a complexidade. */
function valoresUst(catalogo: CatalogoUst): Map<string, number> {
  return new Map((catalogo.data ?? []).flatMap((a) => a.complexidades.map((c) => [String(c.id), c.valorUst] as const)));
}

/** {código: valorUst} das atividades com uma só complexidade (Task que só traz o código na descrição). */
function ustPorCodigo(catalogo: CatalogoUst): Map<string, number> {
  const saida = new Map<string, number>();
  for (const a of catalogo.data ?? []) {
    const m = CODIGO_ATIVIDADE.exec(a.descricaoAtividade ?? "");
    if (m && a.complexidades.length === 1) saida.set(m[1], a.complexidades[0].valorUst);
  }
  return saida;
}

export const PRED = "System.LinkTypes.Dependency-Reverse"; // no item B, aponta para o predecessor A
export const SUCC = "System.LinkTypes.Dependency-Forward";

/** [dependeDe, trava] a partir das relations do TFS. Related e hierarquia não contam. */
function dependencias(rels: Relacao[] | undefined): [number[], number[]] {
  const pred = new Set<number>();
  const succ = new Set<number>();
  for (const r of rels ?? []) {
    if (r.rel !== PRED && r.rel !== SUCC) continue;
    const alvo = Number(String(r.url ?? "").replace(/\/+$/, "").split("/").pop());
    (r.rel === PRED ? pred : succ).add(alvo);
  }
  const ordenar = (s: Set<number>) => [...s].sort((a, b) => a - b);
  return [ordenar(pred), ordenar(succ)];
}

/** Identidade do TFS ("Nome <DOMINIO/login>") -> "Nome"; objeto da API 5+ -> displayName. */
function pessoa(valor: unknown): string | null {
  if (valor && typeof valor === "object") return (valor as { displayName?: string }).displayName || null;
  return valor ? String(valor).split(" <")[0].trim() || null : null;
}

// Time interno da SGD. Só informa: a frente vem do contrato (ADR-017).
const TIME_SGD = new Set(["segov\\framos", "segov\\goliveira", "segov\\dichiy", "segov\\bmcoelho", "fazenda\\apecin"]);

/** Identidade do TFS ("Nome <DOMINIO\\login>" ou objeto da API) -> "dominio\\login" minúsculo. */
export function login(valor: unknown): string | null {
  const texto = valor && typeof valor === "object" ? ((valor as { uniqueName?: string }).uniqueName ?? "") : String(valor ?? "");
  const bruto = /<([^>]+)>/.exec(texto)?.[1] ?? texto;
  return bruto.replaceAll("/", "\\").trim().toLowerCase() || null;
}

const data = (valor: unknown): string | null => (valor ? String(valor).slice(0, 10) : null);
const texto = (valor: unknown): string | null => (valor ? String(valor) : null);

/** 1 linha por work item, com épico/Feature/PBI resolvidos subindo a árvore.
 * `catalogos`: um por contrato. A UST da Task sai do catálogo do contrato gravado
 * nela; Task sem contrato usa o primeiro catálogo (Governo do Estado). */
export function montarItens(
  arvore: Map<number, number | null>,
  brutos: WorkItemBruto[],
  catalogos: CatalogoUst[],
  siglas: Set<string>,
  hoje: string,
  relacoes: Map<number, Relacao[]> = new Map(),
): TfsItem[] {
  const porId = new Map(brutos.map((w) => [w.id, w.fields ?? {}]));
  const campo = (id: number | null | undefined, nome: string) => (id != null ? porId.get(id)?.[nome] : undefined);
  const ustPorContrato = new Map(catalogos.map((c) => [c.contrato ?? "", valoresUst(c)]));
  const padrao = catalogos[0]?.contrato ?? "";
  const xvia = catalogos.find((c) => ehContratoXvia(c.contrato)) ?? {};
  const ustXviaId = valoresUst(xvia);
  const ustXviaCodigo = ustPorCodigo(xvia);

  const ancestral = (itemId: number, tipo: string): number | null => {
    let atual: number | null | undefined = itemId;
    while (atual != null) {
      if (campo(atual, "System.WorkItemType") === tipo) return atual;
      atual = arvore.get(atual);
    }
    return null;
  };
  const titulo = (id: number | null) => (id ? (texto(campo(id, "System.Title")) ?? null) : null);

  const linhas: TfsItem[] = [];
  for (const [itemId, f] of porId) {
    const tipo = String(f["System.WorkItemType"] ?? "");
    const epicoId = ancestral(itemId, "Epic");
    const featureId = ancestral(itemId, "Feature");
    const pbiId = ancestral(itemId, "Product Backlog Item") ?? ancestral(itemId, "Bug");
    const coluna = texto(f["System.BoardColumn"]);
    // Task não tem coluna: herda o tipo de entrega do PBI.
    const colunaRef = tipo === "Task" ? (pbiId ? texto(campo(pbiId, "System.BoardColumn")) : null) : coluna;
    const tags = String(f["System.Tags"] ?? "").split(";").map((t) => t.trim()).filter(Boolean);
    const alterado = data(f["System.ChangedDate"]);
    const lancamento = f["Custom.SGI.LancamentoAtividadeID"];
    const empresa = String(f["Custom.SGI.Empresa"] ?? "").trim() || null;
    const area = String(f["System.AreaPath"] ?? "");
    // Sem contrato na área que a X-VIA fatura, o id só vale no catálogo X-VIA: nunca o do Governo.
    const daXvia = ehContratoXvia(empresa) || (!empresa && naArea(area, AREA_UST));
    const tabela = daXvia ? ustXviaId : (ustPorContrato.get(empresa ?? padrao) ?? new Map<string, number>());
    // Só Task fatura e leva UST: PBI/Feature/Epic nunca têm valor.
    let valorUst = lancamento && tipo === "Task" ? (tabela.get(String(lancamento)) ?? null) : null;
    const atividade = texto(f["Custom.SGI.AtividadeUST"]);
    // Código do catálogo X-VIA: da atividade marcada quando a Task tem o contrato X-VIA;
    // senão do que a X-VIA escreveu na descrição.
    let codigo: string | null = null;
    if (tipo === "Task") {
      const m = ehContratoXvia(empresa) ? CODIGO_ATIVIDADE.exec(atividade ?? "") : null;
      codigo = m ? m[1] : codigoCatalogo(texto(f["System.Description"]));
    }
    if (valorUst == null && !empresa && codigo) valorUst = ustXviaCodigo.get(codigo) ?? null;
    const aberto = !["Done", "Removed"].includes(String(f["System.State"] ?? ""));
    const [dependeDe, trava] = dependencias(relacoes.get(itemId));
    // Órgão: o campo Órgãos/Secretarias vale, do próprio item ou herdado do PBI e da Feature;
    // sem ele, o prefixo da Feature.
    const orgaoCampo =
      [itemId, pbiId, featureId].filter((i): i is number => !!i).map((i) => siglaDoCampo(campo(i, "Custom.SGD.OrgaosSecretarias"))).find(Boolean) ?? null;
    const orgaoFeature = orgaoDaFeature(titulo(featureId) ?? "", siglas);
    const faturado = f["Custom.SGI.Faturado"];
    linhas.push({
      id: itemId,
      tipo,
      titulo: String(f["System.Title"] ?? ""),
      estado: String(f["System.State"] ?? ""),
      coluna,
      area,
      frente: frente(area, tipo, String(f["System.Title"] ?? ""), empresa, epicoId),
      sprint: String(f["System.IterationPath"] ?? ""),
      epicoId,
      epico: titulo(epicoId),
      featureId,
      feature: titulo(featureId),
      pbiId: tipo === "Task" ? pbiId : null,
      orgao: orgaoCampo ? (ALIAS_ORGAO[orgaoCampo] ?? orgaoCampo) : orgaoFeature,
      orgaoOrigem: orgaoCampo ? "campo" : orgaoFeature ? "feature" : null,
      tags,
      tipoEntrega: TIPO_ENTREGA[colunaRef ?? ""] ?? null,
      pendencia: aberto && (tipo === "Product Backlog Item" || tipo === "Bug") && (COLUNAS_PENDENCIA.has(coluna ?? "") || tags.includes(TAG_DEPENDENCIA)),
      criadoEm: data(f["System.CreatedDate"]),
      alteradoEm: alterado,
      fechadoEm: data(f["Microsoft.VSTS.Common.ClosedDate"]),
      prazo: data(f["Microsoft.VSTS.Scheduling.TargetDate"]),
      inicioPrevisto: data(f["Microsoft.VSTS.Scheduling.StartDate"]),
      responsavel: pessoa(f["System.AssignedTo"]),
      timeSgd: TIME_SGD.has(login(f["System.AssignedTo"]) ?? ""),
      dependeDe,
      trava,
      faturado: faturado ? String(faturado).trim() || null : null,
      dataFaturamento: data(f["Custom.SGI.DataFaturamento"]),
      versaoSdp: texto(f["Custom.SGI.VersaoSDP"]),
      diasSemAtualizar: alterado ? Math.round((Date.parse(hoje) - Date.parse(alterado)) / 86_400_000) : null,
      empresa,
      atividadeUst: atividade,
      complexidadeUst: texto(f["Custom.SGI.ComplexidadeUST"]),
      ust: valorUst,
      dataExecucao: data(f["Custom.SGI.DataExecucao"]),
      codigoCatalogo: codigo,
    } as TfsItem);
  }
  return linhas.sort((a, b) => a.id - b.id);
}

type IteracaoBruta = { path: string; name: string; attributes?: { startDate?: string; finishDate?: string; timeFrame?: string } };

export function montarSprints(brutos: IteracaoBruta[]): TfsSprint[] {
  const situacao = { past: "encerrada", current: "atual", future: "futura" } as const;
  return brutos.map((s) => ({
    sprint: s.path,
    nome: s.name,
    inicio: data(s.attributes?.startDate) as string,
    fim: data(s.attributes?.finishDate) as string,
    situacao: situacao[(s.attributes?.timeFrame ?? "") as keyof typeof situacao] ?? "futura",
  }));
}

export type WidgetLido = { titulo: string; queryId: string; groupBy: string | null; ordem: [number, number] };

/** Widget do dashboard -> {titulo, queryId, groupBy, ordem}, ou null se não tem consulta. */
export function lerWidget(w: { name?: string; settings?: string; position?: { row?: number; column?: number } }): WidgetLido | null {
  let s: unknown;
  try {
    s = JSON.parse(w.settings || "{}");
  } catch {
    return null;
  }
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const cfg = s as { queryId?: string; queryName?: string; transformOptions?: { filter?: string; groupBy?: string } };
  const opcoes = cfg.transformOptions ?? {};
  const query = cfg.queryId || opcoes.filter;
  if (!query) return null;
  return {
    titulo: (w.name || cfg.queryName || "").trim(),
    queryId: query,
    groupBy: opcoes.groupBy || null,
    ordem: [w.position?.row ?? 0, w.position?.column ?? 0],
  };
}

/** Contagem por valor do campo do gráfico, maior primeiro. Caminho de sprint/área vira o
 * último trecho; sprint na raiz do projeto ("XVIA") = item sem sprint. */
export function agrupar(valores: unknown[], campoNome = ""): NonNullable<WidgetPainel["grupos"]> {
  const rotulo = (v: unknown) => {
    if (!v) return "Sem valor";
    if (campoNome === "System.IterationPath" && !String(v).includes("\\")) return "Sem sprint";
    return String(v).split("\\").pop() as string;
  };
  const contagem = new Map<string, number>();
  for (const v of valores) contagem.set(rotulo(v), (contagem.get(rotulo(v)) ?? 0) + 1);
  return [...contagem].map(([r, qtd]) => ({ rotulo: r, qtd })).sort((a, b) => b.qtd - a.qtd);
}
