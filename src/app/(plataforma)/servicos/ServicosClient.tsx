"use client";

import { useEffect, useMemo, useState } from "react";
import type { StatusIntervalo } from "@/components/dashboard/AvisoSnapshotAproximado";
import { AvisoVisitasIncompletas } from "@/components/dashboard/AvisoVisitasIncompletas";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { ExportarRelatorioButton } from "@/components/dashboard/ExportarRelatorioButton";
import { RelatorioCapa } from "@/components/dashboard/RelatorioCapa";
import { Tabs, type TabItem } from "@/components/dashboard/Tabs";
import { VisaoGeralTab } from "./VisaoGeralTab";
import { ExplorarTab } from "./ExplorarTab";
import { OrgaosSetoresTab } from "./OrgaosSetoresTab";
import { NovosServicosTab } from "./NovosServicosTab";
import { AcessarServicoTab } from "./AcessarServicoTab";
import { AtualizacoesTab, type DadosAtualizacoes } from "./AtualizacoesTab";
import { usePeriodo } from "@/lib/periodo-context";
import { chavePeriodoFixo, ehPeriodoCorrente, intervaloDoBucket, rotuloPeriodoResolvido } from "@/lib/period-filter";
import type { InventarioResumo, InventarioOrgao, CartaRelacao, PeriodoFixo } from "@/lib/data";
import type { LinhaAcessosCenso } from "@/lib/acessos-censo";
import { agregarPorCarta, cartasDosAcessos, type AcessoSlug, type CartaVisita, type RankVisita } from "@/lib/acessos-cartas";

const ROTULO_PERIODO = { dia: "no dia", semana: "na semana", mes: "no mês", ano: "no ano", intervalo: "no intervalo" };

export type { CartaVisita, RankVisita };
// Shape devolvido por /api/analytics/servicos (período passado ou intervalo) e
// montado dos acessos que o servidor buscou para o período corrente.
export type LiveServicos = {
  porCarta: CartaVisita[];
  porOrgao: RankVisita[];
  porCategoria: RankVisita[];
  porSetor: RankVisita[];
  top5: string[];
  evolucao: Record<string, number | string>[];
};

export function ServicosClient({
  resumo,
  orgaos,
  relacao,
  acessosGravados,
  acessosCenso,
  atualizacoes,
}: {
  resumo: InventarioResumo;
  orgaos: InventarioOrgao[];
  relacao: CartaRelacao[];
  /** Acessos do período corrente, buscados pelo servidor; null se o Matomo não respondeu. */
  acessosGravados: Record<PeriodoFixo, AcessoSlug[]> | null;
  acessosCenso: { linhas: LinhaAcessosCenso[]; porCarta: CartaVisita[] };
  atualizacoes: DadosAtualizacoes;
}) {
  const { estado, min, max } = usePeriodo();
  const [abaAtiva, setAbaAtiva] = useState("visao-geral");
  const range = intervaloDoBucket(estado, min, max);

  // Visitas por carta (Matomo pageviews) — busca ao vivo sempre no
  // /api/analytics/servicos, sub-segundo. Cliques em "Acessar serviço"
  // ficaram fora daqui — cada aba (Explorar / Acessar Serviço) gerencia
  // seu próprio fetch sob demanda, restrito ao órgão selecionado (ver
  // ExplorarTab / AcessarServicoTab).
  const [live, setLive] = useState<LiveServicos | null>(null);
  const [liveRange, setLiveRange] = useState<{ inicio: string; fim: string } | null>(null);
  const [liveStatus, setLiveStatus] = useState<"idle" | "erro">("idle");

  // A aba de atualizações vem só do banco das Cartas: não precisa das visitas
  // do Portal, então não busca (evita chamada lenta e os erros do servidor de
  // estatísticas no log).
  const precisaVisitas = abaAtiva !== "atualizacoes";
  // Período corrente (dia/semana/mês/ano de hoje) já vem pronto do servidor; só
  // período passado, intervalo ou falha no servidor busca pela rota (mesmo critério do Portal MS).
  const periodoAtual = chavePeriodoFixo(estado);
  const precisaLive =
    estado.tipo === "intervalo"
      ? Boolean(estado.inicio && estado.fim)
      : acessosGravados === null || !ehPeriodoCorrente(estado, min, max);

  const gravado = useMemo<LiveServicos>(() => {
    const porCarta = cartasDosAcessos(acessosGravados?.[periodoAtual] ?? [], relacao);
    return { porCarta, ...agregarPorCarta(porCarta), top5: porCarta.slice(0, 5).map((c) => c.titulo), evolucao: [] };
  }, [acessosGravados, periodoAtual, relacao]);

  useEffect(() => {
    if (!precisaVisitas || !precisaLive) return;
    let cancelado = false;
    fetch(`/api/analytics/servicos?inicio=${range.inicio}&fim=${range.fim}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<LiveServicos>;
      })
      .then((data) => {
        if (cancelado) return;
        setLive(data);
        setLiveRange({ inicio: range.inicio, fim: range.fim });
        setLiveStatus("idle");
      })
      .catch(() => {
        if (cancelado) return;
        setLiveStatus("erro");
      });
    return () => {
      cancelado = true;
    };
  }, [range.inicio, range.fim, precisaVisitas, precisaLive]);

  const valido = live !== null && liveRange?.inicio === range.inicio && liveRange?.fim === range.fim;
  const status: StatusIntervalo = !precisaLive || valido ? "ok" : liveStatus === "erro" ? "fallback" : "carregando";
  // Falhou a busca ao vivo: mostra o que o servidor trouxe do período atual, com aviso.
  // Se o servidor também não trouxe nada (acessosGravados null), não mostra ranking zerado.
  const dados: LiveServicos | null = !precisaLive
    ? gravado
    : valido
      ? live
      : liveStatus === "erro" && acessosGravados !== null
        ? gravado
        : null;
  const rotuloPeriodo = ROTULO_PERIODO[estado.tipo];

  const visitasPorSlug = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of dados?.porCarta ?? []) m.set(c.slug, c.visitas);
    return m;
  }, [dados]);

  const cartasAtivas = useMemo(() => relacao.filter((c) => c.ativo), [relacao]);
  const filtroRelatorio = rotuloPeriodoResolvido(estado) || "período atual";

  const abas: TabItem[] = [
    {
      id: "visao-geral",
      label: "1. Visão Geral",
      content: (
        <VisaoGeralTab
          resumo={resumo}
          cartas={cartasAtivas}
          orgaos={orgaos}
          live={dados}
          status={status}
          rotuloPeriodo={rotuloPeriodo}
        />
      ),
    },
    {
      id: "explorar",
      label: "2. Explorar Cartas",
      content: (
        <ExplorarTab
          cartas={cartasAtivas}
          visitasPorSlug={visitasPorSlug}
          range={range}
          status={status}
          rotuloPeriodo={rotuloPeriodo}
        />
      ),
    },
    {
      id: "orgaos",
      label: "3. Órgãos e Setores",
      content: (
        <OrgaosSetoresTab
          acessosCenso={acessosCenso}
          live={dados}
          orgaos={orgaos}
          cartas={cartasAtivas}
          status={status}
          rotuloPeriodo={rotuloPeriodo}
        />
      ),
    },
    {
      id: "novos",
      label: "4. Novos Serviços",
      content: <NovosServicosTab cartas={cartasAtivas} />,
    },
    {
      id: "acessar-servico",
      label: "5. Botão Acessar Serviço",
      content: (
        <AcessarServicoTab
          cartas={cartasAtivas}
          visitasPorSlug={visitasPorSlug}
          rotuloPeriodo={rotuloPeriodo}
          range={range}
          totalCartasAtivas={resumo.ativos}
          totalOrgaos={orgaos.length}
        />
      ),
    },
    {
      id: "atualizacoes",
      label: "6. Atualizações das cartas",
      content: <AtualizacoesTab dados={atualizacoes} range={range} rotuloPeriodo={filtroRelatorio} />,
    },
  ];

  return (
    <div className="flex flex-col flex-1">
      <ContentTopBar title="Carta de Serviços">
        <ExportarRelatorioButton secoes={abas.map((a) => ({ id: a.id, label: a.label }))} ativaId={abaAtiva} filtro={filtroRelatorio} />
      </ContentTopBar>
      <main className="flex-1 p-4 sm:p-6">
        <RelatorioCapa titulo="Carta de Serviços" filtro={filtroRelatorio} />
        <AvisoVisitasIncompletas />
        <Tabs items={abas} ativa={abaAtiva} onAtivaChange={setAbaAtiva} />
      </main>
    </div>
  );
}
