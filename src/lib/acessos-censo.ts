/**
 * Cruza os acessos às cartas com a quantidade de serviços que cada órgão
 * declarou no Censo Digital (TFS #1384498). Período fechado de propósito
 * (01/01 a 21/10/2026): depois a contagem de visitas ficou incompleta.
 * Por isso não reage ao filtro de período.
 */
import type { CartaVisita } from "./acessos-cartas.ts";
import type { OrgaoCenso } from "./censo.ts";

export const PERIODO_ACESSOS_CENSO = "de 01/01 a 21/10/2026";

/** Sigla do Censo quando difere da sigla do inventário de cartas. SAD e SEAD
 * são órgãos diferentes: nunca juntar. */
const SIGLA_INVENTARIO: Record<string, string> = { SEFAZ: "SEFAZ MS", SED: "SED MS", CGE: "CGE MS" };

export type LinhaAcessosCenso = {
  orgaoSigla: string;
  acessos: number;
  cartasAtivas: number;
  /** null = órgão não declarou serviço no Censo. */
  declarados: number | null;
};

export function cruzarAcessosCenso(
  porCarta: Pick<CartaVisita, "orgaoSigla" | "visitas">[],
  censo: OrgaoCenso[],
  ativasPorOrgao: Map<string, number>,
): LinhaAcessosCenso[] {
  const acessos = new Map<string, number>();
  for (const c of porCarta) acessos.set(c.orgaoSigla, (acessos.get(c.orgaoSigla) ?? 0) + c.visitas);
  const declarados = new Map<string, number>();
  for (const o of censo) {
    if (o.cartas.length > 0) declarados.set(SIGLA_INVENTARIO[o.orgaoSigla] ?? o.orgaoSigla, o.cartas.length);
  }
  return [...new Set([...acessos.keys(), ...declarados.keys(), ...ativasPorOrgao.keys()])]
    .map((orgaoSigla) => ({
      orgaoSigla,
      acessos: acessos.get(orgaoSigla) ?? 0,
      cartasAtivas: ativasPorOrgao.get(orgaoSigla) ?? 0,
      declarados: declarados.get(orgaoSigla) ?? null,
    }))
    .sort((a, b) => b.acessos - a.acessos);
}
