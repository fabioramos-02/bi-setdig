import { StoryCard } from "@/components/dashboard/StoryCard";
import { CardLink } from "./Navegacao";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { acoesDaReuniao, numero, type OperationalPlan } from "@/lib/plano-iospd";
import { caixa, Chip, Contato, COR_RESULTADO, nomeFocal, textoSecundario } from "./comum";

/** Aba 1: resultado oficial de 2026, mudanças de 2027 e o critério do plano. */
export function ResultadoTab({ plano }: { plano: OperationalPlan }) {
  const o = plano.official2026;
  const p = plano.proposal2027;
  return (
    <div className="flex flex-col gap-6">
      <StoryCard
        anchor={<>O ciclo de 2026 fechou com <strong>{numero(o.score)} pontos e Selo {o.seal}</strong>. O foco agora é executar as {plano.actions.length} ações que tratam os itens zerados, os parciais e as novas exigências de 2027.</>}
        comoLerRecolhido
          comoLer="O IOSPD é o Índice de Oferta de Serviços Públicos Digitais da ABEP. O resultado de 2026 é oficial e encerrado. O plano reúne só o que ainda precisa de providência: itens que não pontuaram, que pontuaram em parte e o que muda na matriz de 2027."
      />
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <CardLink aba="ranking" destino="Comparar com os Estados" label="Resultado oficial 2026" value={numero(o.score)} sub={`de ${o.maximum} pontos`} cor="var(--ds-color-primary-600)" />
        <CardLink aba="ranking" destino="Ver o ranking dos Estados" label="Posição e reconhecimento" value={`${o.rank}º`} sub={`entre ${o.participants} UFs · Selo ${o.seal}`} />
        <CardLink aba="carteira" resultado="zerado" destino="Ver ações dos itens não pontuados" label="Lacunas de 2026" value={`${o.zero} + ${o.partial}`} sub="não pontuados + parciais" cor="var(--ds-color-danger)" />
        <CardLink aba="carteira" resultado="sem_item" destino="Ver ações dos indicadores novos" label="Mudanças para 2027" value={`${p.new} novos`} sub={`${p.adjusted} ajustados ou unificados`} cor="var(--ds-color-warning)" />
      </div>
      <DashboardSection title="O que entra neste plano">
        <ul className="bi-body flex flex-col gap-2" style={{ color: "var(--ds-color-text-primary)" }}>
          <li><strong>Resultado oficial:</strong> {o.zero} itens zerados e {o.partial} parciais do ciclo encerrado de 2026.</li>
          <li><strong>Proposta 2027:</strong> os {p.new} indicadores novos e os critérios ajustados que pedem providência ainda não comprovada. O texto da evidência vem da proposta do Comitê Técnico Externo.</li>
          <li><strong>Fora do plano:</strong> itens mantidos que já pontuaram integralmente.</li>
          <li><strong>Sem projeção:</strong> o peso de 2027 mostra a relevância na matriz, não uma estimativa de nota futura.</li>
        </ul>
      </DashboardSection>
    </div>
  );
}

/** Aba 2: as cinco frentes de trabalho. */
export function FrentesTab({ plano }: { plano: OperationalPlan }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>Os itens que já pontuaram integralmente e não mudaram não aparecem no plano.</p>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {plano.fronts.map((f, i) => {
          const todas = plano.actions.filter((a) => a.front === f.id);
          const zeradas = todas.filter((a) => a.result2026.status === "zerado").length;
          return (
            <article key={f.id} style={caixa} className="flex flex-col gap-2 break-inside-avoid">
              <span className="bi-caption" style={textoSecundario}>Frente 0{i + 1}</span>
              <h3 className="bi-heading-3" style={{ color: "var(--ds-color-primary-600)" }}>{f.name}</h3>
              <p className="bi-body-small" style={textoSecundario}>{f.description}</p>
              <p className="bi-body mt-auto">
                <strong>{todas.length}</strong> ações{zeradas > 0 && <> · <span style={{ color: COR_RESULTADO.zerado }}>{zeradas} não pontuaram</span></>}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Aba 3: o que foi combinado na reunião de alinhamento de 18/11/2026. */
export function ReuniaoTab({ plano }: { plano: OperationalPlan }) {
  const focal = new Map(plano.focalPoints.map((f) => [f.id, f]));
  const acoes = acoesDaReuniao(plano.actions);
  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>Ações combinadas na reunião de alinhamento de 18/11/2026. As demais estão na carteira de ações.</p>
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
        {acoes.map((a, i) => {
          const f = a.focalPointId ? focal.get(a.focalPointId) : undefined;
          return (
            <article key={a.id} style={caixa} className="flex flex-col gap-2 break-inside-avoid">
              <div className="flex items-center gap-2">
                <strong className="bi-heading-3" style={{ color: "var(--ds-color-primary-600)" }}>{String(i + 1).padStart(2, "0")}</strong>
                <Chip>2027 · {a.indicator2027}</Chip>
              </div>
              <h3 className="bi-body font-semibold">{a.title}</h3>
              <p className="bi-body-small" style={textoSecundario}>{a.action}</p>
              <p className="bi-body-small mt-auto"><strong>{a.owner}</strong>{f && <> · {nomeFocal(f)}</>}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Aba 5: pontos focais. */
export function PontosFocaisTab({ plano }: { plano: OperationalPlan }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>Contatos do vault institucional e da planilha de pontos focais da Rede de Transformação Digital (março de 2026).</p>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {plano.focalPoints.map((f) => (
          <article key={f.id} style={caixa} className="flex flex-col gap-1 break-inside-avoid">
            <span className="bi-caption" style={textoSecundario}>{f.unit}</span>
            <h3 className="bi-body font-semibold">{f.name}</h3>
            <p className="bi-body-small" style={textoSecundario}>{f.role}</p>
            <Contato f={f} />
          </article>
        ))}
      </div>
    </div>
  );
}
