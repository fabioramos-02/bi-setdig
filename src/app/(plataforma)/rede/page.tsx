import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { ExportarRelatorioButton } from "@/components/dashboard/ExportarRelatorioButton";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { RelatorioCapa } from "@/components/dashboard/RelatorioCapa";
import { StoryCard } from "@/components/dashboard/StoryCard";
import { Tabs, type TabItem } from "@/components/dashboard/Tabs";
import { getRede } from "@/lib/data";
import { diasAte, kpisRede, MARCOS, marcosPorOrgao, PACTUACAO_PTD } from "@/lib/rede";
import { EncontrosTab, LoginTab, PontosFocaisTab, PtdTab } from "./Abas";
import { dataBR } from "./comum";
import { VisaoGeral } from "./VisaoGeral";

export const metadata: Metadata = { title: "Rede | SETDIG" };

const TITULO = "Rede";

export default function RedePage() {
  const d = getRede();
  if (d.orgaos.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title={TITULO} />
        <main className="flex-1 p-6"><EmptyCard message="Os dados da Rede ainda não foram carregados aqui." /></main>
      </div>
    );
  }
  const marcos = marcosPorOrgao(d);
  const k = kpisRede(marcos, d);
  const dias = diasAte(PACTUACAO_PTD);
  const filtro = `Rede de Transformação Digital · dados carregados em ${dataBR(d.atualizadoEm)}`;
  const base = marcos.filter((m) => !m.orgao.empresaPublica);
  const atencao = base.filter((m) => m.faixa === "atencao").map((m) => m.orgao.rotulo);
  // Encontros só aparece quando a presença for lançada (pedido do Fabio, 09/12/2026: não mostrar aba vazia).
  const marcosVisiveis = MARCOS.filter((x) => x.id !== "encontros" || k.temPresenca).map((x) => x.id);
  const rotulo = Object.fromEntries(d.orgaos.map((o) => [o.sigla, o.rotulo]));

  const abas: TabItem[] = [
    {
      id: "visao-geral",
      label: "1. Visão Geral",
      content: (
        <div className="flex flex-col gap-6">
          <StoryCard
            anchor={<>{k.comPontoFocal} de {k.total} órgãos têm ponto focal na Rede. Faltam <strong>{dias} dias</strong> para a pactuação dos Planos de Transformação Digital, em 10/03/2027.</>}
            caption={atencao.length ? `Precisam de atenção (faltam 3 marcos ou mais): ${atencao.join(", ")}.` : undefined}
            comoLerRecolhido
            comoLer="Os órgãos estão em faixas conforme quantos marcos da Rede ainda faltam; clique na faixa para abrir. Cada etiqueta é um marco: ✓ feito, ✕ falta, relógio em andamento e tracejado ainda sem informação (não conta como falta). Não é nota: o que importa é o que falta. Use o filtro “Falta” para ver quem ainda deve um marco e clique na sigla para ver tudo sobre o órgão."
          />
          <VisaoGeral orgaos={marcos} marcosVisiveis={marcosVisiveis} />
        </div>
      ),
    },
    { id: "pontos-focais", label: "Pontos focais", content: <PontosFocaisTab marcos={marcos} /> },
    ...(k.temPresenca ? [{ id: "encontros", label: "Encontros", content: <EncontrosTab marcos={marcos} temPresenca /> }] : []),
    { id: "ptd", label: "PTD", content: <PtdTab marcos={marcos} temPtd={k.temPtd} /> },
    { id: "login", label: "Login gov.br", content: <LoginTab d={d} rotulo={rotulo} /> },
  ].map((a, i) => (i === 0 ? a : { ...a, label: `${i + 1}. ${a.label}` }));

  return (
    <div className="flex flex-col flex-1">
      <ContentTopBar title={TITULO}>
        <ExportarRelatorioButton secoes={abas.map((a) => ({ id: a.id, label: a.label }))} filtro={filtro} />
      </ContentTopBar>
      <main className="flex-1 p-4 sm:p-6 min-w-0">
        <RelatorioCapa titulo={TITULO} filtro={filtro} />
        <p className="bi-caption mb-4" style={{ color: "var(--ds-color-text-secondary)" }}>{filtro}.</p>
        <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${k.temPresenca ? "lg:grid-cols-4" : "lg:grid-cols-3"} mb-6`}>
          <MetricCard label="Órgãos com ponto focal" value={`${k.comPontoFocal}/${k.total}`} sub={`${k.comDO} com nomeação publicada no Diário Oficial`} cor="var(--ds-color-primary-600)" />
          {k.temPresenca && <MetricCard label={`Presença no ${k.ultimoEncontro}`} value={`${k.noUltimoEncontro}/${k.total}`} sub="órgãos presentes" />}
          <MetricCard label="Plano de Transformação Digital iniciado" value={k.temPtd ? `${k.ptdIniciado}/${k.total}` : "–"} sub={`${dias} dias até a pactuação (10/03/2027)`} cor="var(--ds-color-warning)" />
          <MetricCard label="Órgãos com login gov.br" value={`${k.comLogin}/${k.total}`} sub={`${k.loginEds} pelo Controlador · ${k.loginSmartPass} já no SmartPass`} />
        </div>
        <Tabs items={abas} />
      </main>
    </div>
  );
}
