"use client";

import { useMemo, useState } from "react";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { StoryCard } from "@/components/dashboard/StoryCard";
import { RankingBarChart } from "@/components/charts/RankingBarChart";
import { ChartLoading } from "@/components/dashboard/ChartLoading";
import { AvisoSnapshotAproximado, type StatusIntervalo } from "@/components/dashboard/AvisoSnapshotAproximado";
import { agruparOrgaosSetores, type OrgaoGrupo } from "@/lib/servicos";
import { calcularInsightConcentracaoOrgaos } from "@/lib/insights";
import type { InventarioOrgao, CartaRelacao } from "@/lib/data";
import type { LiveServicos } from "./ServicosClient";
import type { LinhaAcessosCenso } from "@/lib/acessos-censo";
import type { CartaVisita } from "@/lib/acessos-cartas";
import { AcessosCensoSecao } from "./AcessosCensoSecao";
import { CartasMaisAcessadas } from "./CartasMaisAcessadas";

/** Demanda (acessos no período) × oferta (nº de cartas cadastradas) por órgão
 * e por setor. Setor só aparece depois de rodar o pipeline com a SQL
 * estendida (VPN) — sem ele, a tabela de órgãos cai pro agregado plano
 * (InventarioOrgao) sem afford de expandir, e a seção de setor mostra aviso
 * em vez de dado falso. */
export function OrgaosSetoresTab({
  live,
  acessosCenso,
  orgaos,
  cartas,
  status,
  rotuloPeriodo,
}: {
  live: LiveServicos | null;
  acessosCenso: { linhas: LinhaAcessosCenso[]; porCarta: CartaVisita[] };
  orgaos: InventarioOrgao[];
  cartas: CartaRelacao[];
  status: StatusIntervalo;
  rotuloPeriodo: string;
}) {
  const { grupos, temSetor } = useMemo(() => agruparOrgaosSetores(orgaos, cartas), [orgaos, cartas]);
  const insightConcentracao = useMemo(() => calcularInsightConcentracaoOrgaos(grupos, temSetor), [grupos, temSetor]);

  const totalGeral = grupos.reduce((acc, g) => acc + g.total, 0);

  const avisoSetor = (
    <p className="text-sm" style={{ color: "var(--ds-color-text-muted)" }}>
      A informação de setor ainda não está disponível — depende de uma nova extração do inventário.
    </p>
  );

  return (
    <div className="flex flex-col gap-6">
      <AvisoSnapshotAproximado
        status={status}
        mensagemFallback={
          live
            ? "Não foi possível buscar os acessos do período escolhido agora. Mostrando os acessos do período atual."
            : "Não foi possível buscar os acessos agora. Tente de novo em alguns minutos."
        }
      />

      <AcessosCensoSecao linhas={acessosCenso.linhas} porCarta={acessosCenso.porCarta} />

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        <DashboardSection title={`Órgãos com mais acessos ${rotuloPeriodo}`}>
          <ChartLoading status={status} height={260}>
            <RankingBarChart itens={(live?.porOrgao ?? []).slice(0, 10).map((o) => ({ label: o.rotulo, valor: o.visitas }))} />
          </ChartLoading>
        </DashboardSection>
        <DashboardSection title="Órgãos com mais serviços cadastrados">
          {!temSetor && (
            <p className="mb-3 text-xs" style={{ color: "var(--ds-color-text-muted)" }}>
              Detalhamento por setor ainda não disponível.
            </p>
          )}
          <OrgaoSetorTable grupos={grupos} expansivel={temSetor} />
          <p className="mt-3 pt-3 text-xs" style={{ color: "var(--ds-color-text-muted)", borderTop: "1px solid var(--ds-color-border)" }}>
            Total: {totalGeral.toLocaleString("pt-BR")} serviços em {grupos.length} órgãos.
          </p>
        </DashboardSection>
      </div>

      {live && live.porOrgao.length > 0 && (
        <DashboardSection title={`Cartas mais acessadas de cada órgão ${rotuloPeriodo}`}>
          <CartasMaisAcessadas porCarta={live.porCarta} orgaos={live.porOrgao} rotuloPeriodo={rotuloPeriodo} />
        </DashboardSection>
      )}

      {insightConcentracao && (
        <StoryCard
          anchor={`${insightConcentracao.orgaoSigla} concentra ${insightConcentracao.participacaoPct.toFixed(0)}% dos serviços cadastrados, distribuídos em ${insightConcentracao.totalSetores} setores.`}
          caption={`${insightConcentracao.totalOrgaos} órgãos cadastram serviços no portal — quanto mais concentrado num só, menos distribuída fica a oferta.`}
          comoLer="Participação alta com poucos setores indica um órgão mais centralizado; participação alta com muitos setores indica um órgão grande, mas organizado internamente em várias áreas."
        />
      )}

      <DashboardSection title={`Setores com mais acessos ${rotuloPeriodo}`}>
        {live && live.porSetor.length > 0 ? (
          <ChartLoading status={status} height={260}>
            <RankingBarChart itens={live.porSetor.slice(0, 10).map((s) => ({ label: s.rotulo, valor: s.visitas }))} />
          </ChartLoading>
        ) : (
          avisoSetor
        )}
      </DashboardSection>
    </div>
  );
}

/** Linha = órgão (sigla + total). Clicar expande os setores dele — só quando
 * `expansivel` (dado de setor disponível), senão é só a lista plana. */
function OrgaoSetorTable({ grupos, expansivel }: { grupos: OrgaoGrupo[]; expansivel: boolean }) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const toggle = (sigla: string) =>
    setAbertos((prev) => {
      const next = new Set(prev);
      if (next.has(sigla)) next.delete(sigla);
      else next.add(sigla);
      return next;
    });

  return (
    <div className="flex flex-col">
      <div
        className="flex items-center gap-2 px-3 pb-1.5 text-xs font-semibold uppercase tracking-wide"
        style={{ color: "var(--ds-color-text-muted)" }}
      >
        <span className="flex-1 min-w-0">Órgão</span>
        {expansivel && <span className="w-14 text-right shrink-0">Setores</span>}
        <span className="w-16 text-right shrink-0">Serviços</span>
      </div>
      <ul className="flex flex-col gap-1 max-h-[360px] overflow-y-auto pr-1 print:max-h-none print:overflow-visible">
        {grupos.map((g) => {
          const aberto = expansivel && abertos.has(g.orgaoSigla);
          return (
            <li key={g.orgaoSigla}>
              <button
                type="button"
                onClick={() => expansivel && toggle(g.orgaoSigla)}
                aria-expanded={expansivel ? aberto : undefined}
                className="w-full flex items-center gap-2 py-1.5 px-3 rounded text-sm text-left"
                style={{ background: "var(--ds-color-background-muted)", cursor: expansivel ? "pointer" : "default" }}
              >
                <span className="flex-1 flex items-center gap-2 min-w-0">
                  {expansivel && (
                    <span className="material-icons shrink-0" style={{ fontSize: 18, color: "var(--ds-color-text-muted)" }} aria-hidden>
                      {aberto ? "expand_less" : "expand_more"}
                    </span>
                  )}
                  <span className="font-medium truncate" style={{ color: "var(--ds-color-text-secondary)" }}>
                    {g.orgaoSigla}
                  </span>
                </span>
                {expansivel && (
                  <span className="w-14 text-right shrink-0 text-xs" style={{ color: "var(--ds-color-text-muted)" }}>
                    {g.setores.length.toLocaleString("pt-BR")}
                  </span>
                )}
                <span className="w-16 text-right shrink-0 font-semibold" style={{ color: "var(--ds-color-primary-600)" }}>
                  {g.total.toLocaleString("pt-BR")}
                </span>
              </button>
              {aberto && (
                <ul className="ml-7 mt-1 mb-2 flex flex-col gap-1">
                  {g.setores.map((s) => (
                    <li
                      key={s.setor}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 px-3"
                      style={{ color: "var(--ds-color-text-muted)" }}
                    >
                      <span className="truncate">{s.setor}</span>
                      <span className="shrink-0">{s.total.toLocaleString("pt-BR")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
