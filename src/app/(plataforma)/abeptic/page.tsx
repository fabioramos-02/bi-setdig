import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { ExportarRelatorioButton } from "@/components/dashboard/ExportarRelatorioButton";
import { RelatorioCapa } from "@/components/dashboard/RelatorioCapa";
import type { TabItem } from "@/components/dashboard/Tabs";
import { getPlanoIospd, getRankingUfs } from "@/lib/data";
import { FrentesTab, PontosFocaisTab, ReuniaoTab, ResultadoTab } from "./Abas";
import { CarteiraTab } from "./CarteiraTab";
import { AbasAbeptic } from "./Navegacao";
import { RankingTab } from "./RankingTab";

export const metadata: Metadata = {
  title: "ABEPTIC | SETDIG",
};

const TITULO = "ABEPTIC";

export default function AbepticPage() {
  const plano = getPlanoIospd();
  const ranking = getRankingUfs();

  if (!plano || plano.actions.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title={TITULO} />
        <main className="flex-1 p-6">
          <EmptyCard message="O plano de ações ainda não foi carregado aqui." />
        </main>
      </div>
    );
  }

  const data = (plano.updatedAt ?? plano.generatedAt).slice(0, 10).split("-").reverse().join("/");
  const filtro = `Avaliação ABEP (IOSPD 2026) e plano de ações do ciclo 2027 · atualizado em ${data}`;

  const abas: TabItem[] = [
    { id: "resultado", label: "Resultado 2026", content: <ResultadoTab plano={plano} /> },
    ...(ranking ? [{ id: "ranking", label: "Ranking dos Estados", content: <RankingTab ranking={ranking} /> }] : []),
    { id: "frentes", label: "Frentes", content: <FrentesTab plano={plano} /> },
    { id: "reuniao", label: "Reunião de 18/11", content: <ReuniaoTab plano={plano} /> },
    { id: "carteira", label: "Carteira de ações", content: <CarteiraTab plano={plano} /> },
    { id: "pontos-focais", label: "Pontos focais", content: <PontosFocaisTab plano={plano} /> },
  ].map((a, i) => ({ ...a, label: `${i + 1}. ${a.label}` }));

  return (
    <div className="flex flex-col flex-1">
      <ContentTopBar title={TITULO}>
        <ExportarRelatorioButton secoes={abas.map((a) => ({ id: a.id, label: a.label }))} filtro={filtro} />
      </ContentTopBar>
      <main className="flex-1 p-4 sm:p-6 min-w-0">
        <RelatorioCapa titulo={TITULO} filtro={filtro} />
        <p className="bi-caption mb-4" style={{ color: "var(--ds-color-text-secondary)" }}>{filtro}.</p>
        <AbasAbeptic items={abas} />
      </main>
    </div>
  );
}
