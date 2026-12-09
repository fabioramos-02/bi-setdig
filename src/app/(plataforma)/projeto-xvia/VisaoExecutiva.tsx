import { fmtData, fmtNum } from "@/lib/tfs";
import type { prepararResumoXvia } from "@/lib/xvia-resumo";
import type { gestaoSgd, prepararFrentes } from "@/lib/xvia-frentes";
import type { NavegarProjeto } from "@/lib/xvia-navegacao";
import { OrigemBotao } from "./OrigemBotao";
import { LinkItem } from "./comum";
import styles from "./projeto-xvia.module.css";

type Props = {
  resumo: ReturnType<typeof prepararResumoXvia>;
  frentes: ReturnType<typeof prepararFrentes>;
  sgd: ReturnType<typeof gestaoSgd>;
  onNavegar: NavegarProjeto;
};

/** Visão do Secretário por frente (retorno da Duda, 09/12/2026, Task #1388852): o que já foi entregue
 * em cada frente, como está cada módulo, o que falta e quem resolve, e o que a SGD fez. Uso do contrato
 * e financeiro ficam na visão do Gerente e no Detalhamento. As 5 perguntas continuam no secretario.json. */
export function VisaoExecutiva({ resumo: r, frentes: f, sgd, onNavegar }: Props) {
  const verCronograma = (modulo?: string) => onNavegar({ nivel: "gerente", aba: "cronograma", filtros: modulo ? { modulo } : undefined });
  return <section aria-labelledby="t-secretario" className={styles.secretario}>
    <h2 id="t-secretario">Visão do Secretário</h2>
    <p className={styles.contexto}>{r.cabecalho}</p>
    <p className={styles.ancora}>{f.frase}</p>

    <section aria-labelledby="t-frentes" className={styles.blocoSec}>
      <h3 id="t-frentes">O que já foi entregue em cada frente?</h3>
      <ul className={styles.frentes}>
        {f.frentes.filter((x) => x.total > 0).map((x) => <li key={x.id}>
          <div className={styles.tituloLinha}>
            <h4>{x.nome}</h4>
            <span className={styles.numFrente}><b>{fmtNum(x.prontos)}</b> de {fmtNum(x.total)} prontas</span>
          </div>
          <div className={styles.barra} role="img" aria-label={`${x.pct}% das entregas prontas`}><span style={{ width: `${x.pct}%` }} /></div>
          <p className={styles.contexto}>{x.descricao}</p>
          {x.destaques.length > 0 && <>
            <p className={styles.rotulo}>Entregas recentes</p>
            <ul className={styles.destaques}>{x.destaques.map((d) => <li key={d.id}><LinkItem item={d} /></li>)}</ul>
          </>}
          <p className={styles.falta}><b>O que falta:</b> {x.falta}</p>
        </li>)}
      </ul>
      {f.outras.length > 0 && <p className={styles.contexto}>Fora das frentes: {f.outras.map((o) => `${o.nome} (${fmtNum(o.prontos)} de ${fmtNum(o.total)} prontas)`).join("; ")}.</p>}
    </section>

    <section aria-labelledby="t-modulos" className={styles.blocoSec}>
      <div className={styles.tituloLinha}>
        <h3 id="t-modulos">Como está cada módulo?</h3>
        <button type="button" className={`${styles.link} print:hidden`} onClick={() => verCronograma()}>Ver cronograma</button>
      </div>
      {f.frentes.filter((x) => x.modulos.length > 0).map((x) => <div key={x.id}>
        <p className={styles.rotulo}>{x.nome}</p>
        <ul className={styles.modulos}>{x.modulos.map((m) => {
          const pct = m.total ? Math.round((m.prontos / m.total) * 100) : 0;
          return <li key={String(m.id)}>
            <button type="button" className={styles.link} onClick={() => verCronograma(m.titulo)} aria-label={`Ver cronograma de ${m.nome}`}>{m.nome}</button>
            <div className={styles.barra} role="img" aria-label={`${m.prontos} de ${m.total} prontas`}><span style={{ width: `${pct}%` }} /></div>
            <span className={styles.numFrente}>{fmtNum(m.prontos)} de {fmtNum(m.total)}</span>
          </li>;
        })}</ul>
      </div>)}
    </section>

    <section aria-labelledby="t-falta" className={styles.blocoSec}>
      <h3 id="t-falta">O que falta resolver e quem resolve?</h3>
      {f.pendencias.length === 0 ? <p className={styles.contexto}>Nada parado ou atrasado no registro.</p>
        : <ul className={styles.pendencias}>{f.pendencias.map((p) => <li key={p.id}>
          <div className={styles.tituloLinha}>
            <b>{p.texto}</b>
            <OrigemBotao origem={{ rotulo: p.texto, numero: p.texto, detalhe: p.explica, itens: p.itens, agruparPor: "epico" }} />
          </div>
          <p className={styles.contexto}>{p.explica} {p.quem ? `Responsável no registro: ${p.quem}.` : "Sem responsável no registro."}</p>
        </li>)}</ul>}
    </section>

    <section aria-labelledby="t-sgd" className={styles.blocoSec}>
      <h3 id="t-sgd">O que a SGD fez na gestão do projeto?</h3>
      <p className={styles.texto}><b>{fmtNum(sgd.mes.tarefas)}</b> tarefas da SGD concluídas em {r.nomeMes} ({fmtNum(sgd.anterior.tarefas)} em {r.nomeMesAnterior}) e <b>{fmtNum(sgd.mes.entregas)}</b> entregas fechadas no mês ({fmtNum(sgd.anterior.entregas)} no mês anterior).</p>
      {sgd.recentes.length > 0 && <>
        <p className={styles.rotulo}>Entregas recentes da SGD</p>
        <ul className={styles.destaques}>{sgd.recentes.map((d) => <li key={d.id}><LinkItem item={d} /> <span className={styles.contexto}>· {fmtData(d.fechadoEm)}</span></li>)}</ul>
      </>}
    </section>
  </section>;
}
