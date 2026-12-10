/**
 * Ecossistema digital do Portal Único (aba 7): contagens e catálogos dos
 * sistemas com login Gov.BR, com assinatura Gov.BR e dos serviços com
 * formulário digital. Puro (sem servidor), testado em ecossistema.test.ts.
 */
import { urlDaCarta } from "./acessos-cartas.ts";
import type { AmbienteAplicacao, CartaRelacao, FormularioFormFlow, PortalUnicoAplicacaoRelacao } from "./data.ts";

/** Formulário publicado no FormFlow = carta ativa cujo botão "Acessar serviço"
 *  leva ao Meu Painel do portal (`/workspace/formularios/<slug>`). */
const MARCA_FORMULARIO = "ms.gov.br/workspace/formularios/";

export function formulariosDasCartas(cartas: CartaRelacao[]): FormularioFormFlow[] {
  return cartas
    .filter((c) => c.ativo && (c.urlExterno ?? "").includes(MARCA_FORMULARIO))
    .map((c) => ({
      titulo: c.titulo,
      orgaoSigla: c.orgaoSigla,
      linkCarta: c.categoria && c.slug ? urlDaCarta(c) : null,
      linkFormulario: c.urlExterno as string,
    }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
}

export function contagemPorAmbiente(sistemas: PortalUnicoAplicacaoRelacao[]): Record<AmbienteAplicacao, number> {
  const c: Record<AmbienteAplicacao, number> = { prod: 0, hom: 0, dev: 0 };
  for (const s of sistemas) c[s.ambiente]++;
  return c;
}

/** Primeira palavra da sigla de cada órgão das cartas ("SEFAZ MS" → "SEFAZ"). */
export function siglasConhecidas(cartas: Pick<CartaRelacao, "orgaoSigla">[]): Set<string> {
  const s = new Set<string>();
  for (const c of cartas) {
    const sigla = normalizar(c.orgaoSigla).split(" ")[0];
    if (sigla) s.add(sigla);
  }
  return s;
}

/** Grafias que aparecem nos nomes dos sistemas e não batem com a sigla oficial. */
const APELIDOS: Record<string, string> = { SESJUSP: "SEJUSP" };
/** Secretaria que aparece junto da vinculada ("CRAF - CBMMS - SEJUSP"):
 *  a vinculada é mais específica e vence. */
const SECRETARIAS_MAE = new Set(["SEJUSP", "SES", "SEMADESC", "SAD", "SEGOV", "SEAD"]);
export const ORGAO_NAO_IDENTIFICADO = "Não identificado";

/** Órgão de um sistema lido do próprio nome (não há campo de órgão no
 *  cadastro de sistemas). Sem sigla conhecida no nome → "Não identificado". */
export function orgaoDoNome(nome: string, siglas: Set<string>): string {
  const achadas = normalizar(nome)
    .split(/[^A-Z0-9]+/)
    .map((t) => APELIDOS[t] ?? t)
    .filter((t) => t && siglas.has(t));
  if (achadas.length === 0) return ORGAO_NAO_IDENTIFICADO;
  return achadas.find((t) => !SECRETARIAS_MAE.has(t)) ?? achadas[0];
}

/** Lista de órgãos para o filtro, em ordem alfabética, "Não identificado" por último. */
export function orgaosDaLista(orgaos: string[]): string[] {
  return [...new Set(orgaos)].sort((a, b) => {
    if (a === ORGAO_NAO_IDENTIFICADO) return 1;
    if (b === ORGAO_NAO_IDENTIFICADO) return -1;
    return a.localeCompare(b, "pt-BR");
  });
}

/** Opções de filtro com a contagem de cada valor: "SEJUSP (5)". */
export function opcoesComContagem(valores: string[], ordem: string[]): { valor: string; rotulo: string }[] {
  const n = new Map<string, number>();
  for (const v of valores) n.set(v, (n.get(v) ?? 0) + 1);
  return ordem.map((v) => ({ valor: v, rotulo: `${v} (${n.get(v) ?? 0})` }));
}

/** "2026-08-27T00:00:00+00:00" → "27/08/2026". */
export function dataCurta(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Campo_Grande" });
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
}
