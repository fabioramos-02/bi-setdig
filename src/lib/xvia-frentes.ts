/** Visão do Secretário por frente (retorno da Duda, 09/12/2026, Task #1388852).
 * Agrupa os épicos de módulo da X-VIA em quatro frentes, aprovadas pelo Fabio em 09/12/2026.
 * Só reaproveita as contas do cronograma (montarPorFeature): nenhuma régua nova. */
import { montarPorFeature, type Situacao } from "./cronograma.ts";
import { fmtNum, soXvia, type TfsItem, type TfsSprint } from "./tfs.ts";
import { quemNoRegistro } from "./xvia-resumo.ts";

export type Frente = { id: string; nome: string; descricao: string; epicos: number[] };

/** Épicos do TFS (ids) de cada frente. Épico fora desta lista aparece em "Outras entregas". */
export const FRENTES: Frente[] = [
  { id: "base", nome: "Plataforma base", descricao: "Instalação, login único e integrações que os outros módulos usam.", epicos: [1360778, 1363267, 1364018, 1364206] },
  { id: "canais", nome: "Canais ao cidadão", descricao: "Portal, aplicativo, serviços e área logada.", epicos: [1362036, 1355413, 1364205] },
  { id: "conteudo", nome: "Conteúdo e experiência", descricao: "Gestão das cartas de serviço e design das telas.", epicos: [1361689, 1364283] },
  { id: "ferramentas", nome: "Ferramentas para os órgãos", descricao: "Formulários, fluxos, serviços com código próprio e agentes de IA.", epicos: [1363259, 1375203, 1335269, 1363268] },
];

export type ModuloFrente = { id: number | null; nome: string; titulo: string; prontos: number; total: number; abertos: number; contagem: Partial<Record<Situacao, number>> };
export type ResumoFrente = Frente & {
  modulos: ModuloFrente[]; prontos: number; total: number; pct: number;
  destaques: TfsItem[]; falta: string; atrasadas: number; esperando: number;
};
export type Pendencia = { id: string; texto: string; explica: string; quem: string | null; itens: TfsItem[] };

const pctDe = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** "UX - Desgin" → "UX (design das telas)": nome legível sem mexer no título do TFS. */
export function nomeModulo(titulo: string): string {
  return /^UX\b/i.test(titulo) ? "UX (design das telas)" : titulo;
}

export function prepararFrentes(itens: TfsItem[], sprints: TfsSprint[], hoje: string) {
  const xv = soXvia(itens);
  const macro = montarPorFeature(xv, sprints, null, hoje);
  const linhaDe = new Map(macro.linhas.map((l) => [l.id, l]));
  const fechado = (p: TfsItem) => p.fechadoEm ?? p.alteradoEm ?? "";

  const frentes: ResumoFrente[] = FRENTES.map((f) => {
    const linhas = f.epicos.map((id) => linhaDe.get(id)).filter((l) => !!l && l.total > 0);
    const modulos: ModuloFrente[] = linhas.map((l) => ({
      id: l!.id, nome: nomeModulo(l!.titulo), titulo: l!.titulo, prontos: l!.prontos, total: l!.total, abertos: l!.total - l!.prontos, contagem: l!.contagem,
    }));
    const pbis = linhas.flatMap((l) => l!.pbis);
    const prontos = modulos.reduce((s, m) => s + m.prontos, 0);
    const total = modulos.reduce((s, m) => s + m.total, 0);
    const prontosItens = pbis.filter((p) => macro.situacao.get(p.id) === "concluido");
    const maisAberto = [...modulos].sort((a, b) => b.abertos - a.abertos)[0];
    const abertos = total - prontos;
    return {
      ...f, modulos, prontos, total, pct: pctDe(prontos, total),
      destaques: [...prontosItens].sort((a, b) => fechado(b).localeCompare(fechado(a))).slice(0, 2),
      falta: !total ? "Nenhuma entrega registrada nesta frente."
        : !abertos ? "Todas as entregas registradas estão prontas."
        : `Faltam ${fmtNum(abertos)} ${abertos === 1 ? "entrega" : "entregas"}, a maior parte em ${maisAberto.nome} (${fmtNum(maisAberto.abertos)}).`,
      atrasadas: modulos.reduce((s, m) => s + (m.contagem.atrasado ?? 0), 0),
      esperando: modulos.reduce((s, m) => s + (m.contagem.esperando ?? 0), 0),
    };
  });

  const naFrente = new Set(FRENTES.flatMap((f) => f.epicos));
  const outras = macro.linhas.filter((l) => !naFrente.has(l.id as number) && l.total > 0);
  const prontos = frentes.reduce((s, f) => s + f.prontos, 0);
  const total = frentes.reduce((s, f) => s + f.total, 0);
  const comEntregas = frentes.filter((f) => f.total > 0);
  const ordenadas = [...comEntregas].sort((a, b) => b.pct - a.pct);
  const frase = !total ? "Não há entregas da X-VIA registradas nas frentes."
    : `${fmtNum(prontos)} de ${fmtNum(total)} entregas da X-VIA estão prontas (${pctDe(prontos, total)}%). `
      + (ordenadas.length > 1
        ? `${ordenadas[0].nome} é a frente mais avançada (${fmtNum(ordenadas[0].prontos)} de ${fmtNum(ordenadas[0].total)}); ${ordenadas.at(-1)!.nome} é a que mais tem pela frente (${fmtNum(ordenadas.at(-1)!.prontos)} de ${fmtNum(ordenadas.at(-1)!.total)}).`
        : "");

  // O que falta e quem resolve: cada linha diz o que é o número e quem aparece no registro.
  const decisao = xv.filter((p) => p.coluna === "Aguardando decisão" && p.estado !== "Removed" && p.estado !== "Done");
  const impedidas = xv.filter((p) => p.coluna === "Impedido" && p.estado !== "Removed" && p.estado !== "Done");
  const semPronto = frentes.flatMap((f) => f.modulos).filter((m) => m.total >= 5 && m.prontos === 0);
  const pendencias: Pendencia[] = [];
  if (decisao.length) pendencias.push({ id: "decisao", texto: `${fmtNum(decisao.length)} ${decisao.length === 1 ? "entrega aguarda" : "entregas aguardam"} decisão`, explica: "Paradas até alguém decidir o caminho.", quem: quemNoRegistro(decisao), itens: decisao });
  if (impedidas.length) pendencias.push({ id: "impedidas", texto: `${fmtNum(impedidas.length)} ${impedidas.length === 1 ? "entrega impedida" : "entregas impedidas"}`, explica: "Dependem de algo fora da equipe, como acesso, ambiente ou outro órgão.", quem: quemNoRegistro(impedidas), itens: impedidas });
  if (macro.aFazer.atrasos.length) pendencias.push({ id: "atrasos", texto: `${fmtNum(macro.aFazer.atrasos.length)} ${macro.aFazer.atrasos.length === 1 ? "atraso" : "atrasos"} de desenvolvimento`, explica: "A sprint terminou e o trabalho continua aberto. É atraso da X-VIA.", quem: quemNoRegistro(macro.aFazer.atrasos), itens: macro.aFazer.atrasos });
  if (macro.aFazer.replanejar.length) pendencias.push({ id: "replanejar", texto: `${fmtNum(macro.aFazer.replanejar.length)} ${macro.aFazer.replanejar.length === 1 ? "entrega precisa" : "entregas precisam"} de nova data`, explica: "Estavam numa sprint que já terminou e nem começaram. Não é atraso de desenvolvimento: falta definir a prioridade e a sprint.", quem: quemNoRegistro(macro.aFazer.replanejar), itens: macro.aFazer.replanejar });
  for (const m of semPronto) {
    const ps = macro.linhas.find((l) => l.id === m.id)?.pbis ?? [];
    pendencias.push({ id: `sem-pronto-${m.id}`, texto: `${m.nome}: nenhuma das ${fmtNum(m.total)} entregas está pronta no registro`, explica: "Confirmar com a X-VIA se o quadro está atualizado.", quem: quemNoRegistro(ps), itens: ps });
  }

  return { frentes, outras: outras.map((l) => ({ nome: nomeModulo(l.titulo), prontos: l.prontos, total: l.total })), prontos, total, frase, pendencias: pendencias.slice(0, 5) };
}

/** O que a SGD fez: itens [SGD] concluídos no mês e no anterior, e os mais recentes. */
export function gestaoSgd(itens: TfsItem[], hoje: string) {
  const sgd = itens.filter((i) => i.frente === "SGD" && i.estado === "Done" && i.fechadoEm);
  const mes = hoje.slice(0, 7);
  const d = new Date(`${mes}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1);
  const anterior = d.toISOString().slice(0, 7);
  const doMes = sgd.filter((i) => i.fechadoEm!.startsWith(mes));
  const doAnterior = sgd.filter((i) => i.fechadoEm!.startsWith(anterior));
  const entregas = (l: TfsItem[]) => l.filter((i) => i.tipo !== "Task");
  const recentes = entregas(sgd).sort((a, b) => b.fechadoEm!.localeCompare(a.fechadoEm!)).slice(0, 5);
  return {
    mes: { tarefas: doMes.filter((i) => i.tipo === "Task").length, entregas: entregas(doMes).length },
    anterior: { tarefas: doAnterior.filter((i) => i.tipo === "Task").length, entregas: entregas(doAnterior).length },
    recentes: recentes.map((i) => ({ id: i.id, titulo: i.titulo.replace(/^\[SGD\]\s*-?\s*/, ""), fechadoEm: i.fechadoEm! })),
  };
}
