/**
 * Painel Rede (Rede de Transformação Digital): tipos dos datasets rede/v1 e smartpass/v1 e os marcos por órgão.
 * O cadastro de órgãos e as grafias aceitas vêm de data-platform/transform/rede.py (a regra mora só lá); aqui só se
 * aplica a mesma chave para cruzar inventário, censo, login e SmartPass. Design: docs/rede-transformacao-digital.md.
 */
export type OrgaoRede = { sigla: string; rotulo: string; nome: string; empresaPublica: boolean; grafias: string[] };
/** Só nome e e-mail institucional: o repositório do BI é público (decisão de 09/12/2026). */
export type PontoFocal = {
  orgaoSigla: string;
  papel: "titular" | "suplente";
  nome: string;
  email: string | null;
  noGrupo: boolean | null;
  publicadoDO: boolean | null;
};
export type Presenca = { orgaoSigla: string; evento: string; data: string | null };
export type SituacaoPtd = "nao_iniciou" | "em_elaboracao" | "pactuado";
export type Ptd = { orgaoSigla: string; situacao: SituacaoPtd; data: string | null; link: string | null };
export type StatusAmbiente = { status: string; desde: string | null };
export type Ambiente = "local" | "des" | "hom" | "prod";
export type SistemaSmartPass = {
  orgao: string;
  orgaoNome: string | null;
  sistema: string;
  nome: string;
  ambientes: Record<Ambiente, StatusAmbiente>;
};
export type SmartPass = { geradoEm: string; rotulos: Record<string, string>; sistemas: SistemaSmartPass[] };
export type LoginEds = { orgao: string; orgaoSigla: string | null; sistema: string; fonte: string };

export type DadosRede = {
  orgaos: OrgaoRede[];
  pontosFocais: PontoFocal[];
  presencas: Presenca[];
  ptd: Ptd[];
  smartpass: SmartPass | null;
  loginEds: LoginEds[];
  /** siglas (como vieram) de quem enviou o inventário de sistemas */
  inventario: string[];
  /** siglas (como vieram) com serviços no censo */
  censo: string[];
  atualizadoEm: string | null;
};

/** Encontros da Rede, na ordem. O último é o que vale no topo do painel. */
export const ENCONTROS = ["I Encontro", "II Encontro"] as const;
export const PACTUACAO_PTD = "2027-03-10";

export const ROTULO_PTD: Record<SituacaoPtd | "sem_info", string> = {
  nao_iniciou: "Não iniciou",
  em_elaboracao: "Em elaboração",
  pactuado: "Pactuado",
  sem_info: "Sem informação",
};

/** Login gov.br do órgão: SmartPass (nova plataforma) manda; senão, o Controlador da EDS. */
export type Login = "smartpass_producao" | "smartpass" | "eds" | "nenhum";
export const ROTULO_LOGIN: Record<Login, string> = {
  smartpass_producao: "No SmartPass, em produção",
  smartpass: "Migrando para o SmartPass",
  eds: "Pelo Controlador",
  nenhum: "Sem login gov.br",
};

export type MarcoId = "pontoFocal" | "diarioOficial" | "encontros" | "inventario" | "censo" | "login" | "ptd";
/** `curto` vai nas etiquetas da visão geral; `rotulo`, por extenso, em filtro e ficha. */
export const MARCOS: { id: MarcoId; rotulo: string; curto: string }[] = [
  { id: "pontoFocal", rotulo: "Ponto focal", curto: "Ponto focal" },
  { id: "diarioOficial", rotulo: "Nomeação no Diário Oficial", curto: "Diário Oficial" },
  { id: "encontros", rotulo: "Presença nos encontros", curto: "Encontros" },
  { id: "inventario", rotulo: "Inventário de sistemas", curto: "Inventário" },
  { id: "censo", rotulo: "Censo de serviços", curto: "Censo" },
  { id: "login", rotulo: "Login gov.br", curto: "Login gov.br" },
  { id: "ptd", rotulo: "Plano de Transformação Digital", curto: "PTD" },
];
export type EstadoMarco = "feito" | "andamento" | "falta" | "sem_info";
export type Faixa = "atencao" | "andamento" | "completo";
export const ROTULO_FAIXA: Record<Faixa, string> = {
  atencao: "Precisa de atenção",
  andamento: "Em andamento",
  completo: "Completo",
};

export type MarcosOrgao = {
  orgao: OrgaoRede;
  titular: PontoFocal | null;
  suplente: PontoFocal | null;
  temPontoFocal: boolean;
  publicadoDO: boolean;
  noGrupo: boolean;
  encontros: string[];
  inventario: boolean;
  censo: boolean;
  login: Login;
  sistemasSmartPass: SistemaSmartPass[];
  sistemasEds: LoginEds[];
  ptd: Ptd | null;
  estados: Record<MarcoId, EstadoMarco>;
  faixa: Faixa;
  /** quantos marcos o órgão cumpre (para ordenar; não é nota). */
  cumpridos: number;
};

/** Mesma chave de transform/rede.py: sem acento, maiúscula, só letras e números. */
export function chave(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function indiceGrafias(orgaos: OrgaoRede[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const o of orgaos) for (const g of o.grafias) m.set(g, o.sigla);
  return m;
}

export function loginDe(sp: SistemaSmartPass[], eds: LoginEds[]): Login {
  const status = sp.flatMap((s) => Object.values(s.ambientes).map((a) => a.status));
  if (status.includes("liberado_producao")) return "smartpass_producao";
  if (status.some((s) => s !== "nao_solicitado")) return "smartpass";
  return eds.length > 0 ? "eds" : "nenhum";
}

const ORDEM_AMBIENTE: Ambiente[] = ["prod", "hom", "des", "local"];
const NOME_AMBIENTE: Record<Ambiente, string> = { prod: "Produção", hom: "Homologação", des: "Desenvolvimento", local: "Local" };

/** Situação de um sistema no SmartPass pelo ambiente mais avançado já pedido. */
export function situacaoSmartPass(s: SistemaSmartPass, rotulos: Record<string, string>): string {
  const amb = ORDEM_AMBIENTE.find((a) => s.ambientes[a].status !== "nao_solicitado");
  if (!amb) return "Não solicitado";
  const r = rotulos[s.ambientes[amb].status] ?? s.ambientes[amb].status;
  return `${NOME_AMBIENTE[amb]}: ${r.charAt(0).toLowerCase()}${r.slice(1)}`;
}

/** Faixa pelo que falta (marco sem informação não conta como falta). */
export function faixaDe(estados: Record<MarcoId, EstadoMarco>): Faixa {
  const faltam = Object.values(estados).filter((e) => e === "falta").length;
  return faltam >= 3 ? "atencao" : faltam > 0 ? "andamento" : "completo";
}

export function marcosPorOrgao(d: DadosRede): MarcosOrgao[] {
  const idx = indiceGrafias(d.orgaos);
  const sigla = (s: string) => idx.get(chave(s));
  const inventario = new Set(d.inventario.map(sigla));
  const censo = new Set(d.censo.map(sigla));
  const temPresenca = d.presencas.length > 0;
  const temPtd = d.ptd.length > 0;
  return d.orgaos
    .map((orgao) => {
      const pfs = d.pontosFocais.filter((p) => p.orgaoSigla === orgao.sigla);
      const encontros = ENCONTROS.filter((e) => d.presencas.some((p) => p.orgaoSigla === orgao.sigla && p.evento === e));
      const sistemasSmartPass = (d.smartpass?.sistemas ?? []).filter((s) => sigla(s.orgao) === orgao.sigla);
      const sistemasEds = d.loginEds.filter((l) => l.orgaoSigla === orgao.sigla);
      const ptd = d.ptd.find((p) => p.orgaoSigla === orgao.sigla) ?? null;
      const login = loginDe(sistemasSmartPass, sistemasEds);
      const temPontoFocal = pfs.length > 0;
      const publicadoDO = pfs.some((p) => p.publicadoDO === true);
      const estados: Record<MarcoId, EstadoMarco> = {
        pontoFocal: temPontoFocal ? "feito" : "falta",
        diarioOficial: publicadoDO ? "feito" : "falta",
        encontros: !temPresenca ? "sem_info" : encontros.length === ENCONTROS.length ? "feito" : encontros.length ? "andamento" : "falta",
        inventario: inventario.has(orgao.sigla) ? "feito" : "falta",
        censo: censo.has(orgao.sigla) ? "feito" : "falta",
        login: login === "nenhum" ? "falta" : login === "smartpass" ? "andamento" : "feito",
        ptd: !temPtd ? "sem_info" : !ptd || ptd.situacao === "nao_iniciou" ? "falta" : ptd.situacao === "em_elaboracao" ? "andamento" : "feito",
      };
      return {
        orgao,
        titular: pfs.find((p) => p.papel === "titular") ?? null,
        suplente: pfs.find((p) => p.papel === "suplente") ?? null,
        temPontoFocal,
        publicadoDO,
        noGrupo: pfs.some((p) => p.noGrupo === true),
        encontros: [...encontros],
        inventario: inventario.has(orgao.sigla),
        censo: censo.has(orgao.sigla),
        login,
        sistemasSmartPass,
        sistemasEds,
        ptd,
        estados,
        faixa: faixaDe(estados),
        cumpridos: Object.values(estados).filter((e) => e === "feito").length,
      };
    })
    .sort((a, b) => Number(a.orgao.empresaPublica) - Number(b.orgao.empresaPublica) || a.cumpridos - b.cumpridos || a.orgao.sigla.localeCompare(b.orgao.sigla));
}

export function diasAte(iso: string, hoje: Date = new Date()): number {
  const alvo = new Date(`${iso}T00:00:00`);
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((alvo.getTime() - h.getTime()) / 86_400_000);
}

export type KpisRede = {
  total: number;
  comPontoFocal: number;
  comDO: number;
  ultimoEncontro: string;
  noUltimoEncontro: number;
  temPresenca: boolean;
  ptdIniciado: number;
  temPtd: boolean;
  comLogin: number;
  loginEds: number;
  loginSmartPass: number;
};

/** Empresa pública (indicação opcional) fica fora do total. */
export function kpisRede(marcos: MarcosOrgao[], d: DadosRede): KpisRede {
  const base = marcos.filter((m) => !m.orgao.empresaPublica);
  const ultimo = ENCONTROS[ENCONTROS.length - 1];
  return {
    total: base.length,
    comPontoFocal: base.filter((m) => m.temPontoFocal).length,
    comDO: base.filter((m) => m.publicadoDO).length,
    ultimoEncontro: ultimo,
    noUltimoEncontro: base.filter((m) => m.encontros.includes(ultimo)).length,
    temPresenca: d.presencas.length > 0,
    ptdIniciado: base.filter((m) => m.ptd && m.ptd.situacao !== "nao_iniciou").length,
    temPtd: d.ptd.length > 0,
    comLogin: base.filter((m) => m.login !== "nenhum").length,
    loginEds: base.filter((m) => m.login === "eds").length,
    loginSmartPass: base.filter((m) => m.login === "smartpass" || m.login === "smartpass_producao").length,
  };
}
