import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import {
  getDatasetUpdatedAt,
  getTfsContrato,
  getTfsEtpUst,
  getTfsFinanceiro,
  getTfsItens,
  getTfsPainelTime,
  getTfsSprints,
  getTfsStakeholders,
} from "@/lib/data";
import { diasDesde } from "@/lib/tfs-painel";
import { ProjetoXviaClient } from "./ProjetoXviaClient";

export const metadata: Metadata = {
  title: "Relatório X-VIA | SETDIG",
  // Gestão interna do contrato (pendências, UST, valores): fora de buscadores,
  // do sitemap e do índice em markdown do proxy.
  robots: { index: false, follow: false },
};

export default function ProjetoXviaPage() {
  const itens = getTfsItens();
  const atualizadoEm = getDatasetUpdatedAt("tfs", "itens");

  if (itens.length === 0 || !atualizadoEm) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Relatório X-VIA" />
        <main className="flex-1 p-6">
          <EmptyCard message="Ainda não há dados do TFS disponíveis aqui." />
        </main>
      </div>
    );
  }

  const painelEm = getDatasetUpdatedAt("tfs", "painel-time");
  const painel = {
    widgets: getTfsPainelTime(),
    atualizadoEm: painelEm,
    // Medido no build: a Vercel rebuilda a cada commit do refresh automático,
    // então atraso grande aqui = refresh parado (aviso visível na aba).
    diasSemAtualizar: painelEm ? diasDesde(painelEm, new Date()) : null,
  };

  return (
    // Filtros ficam na URL (useSearchParams) — exige Suspense.
    <Suspense>
      <ProjetoXviaClient
        itens={itens}
        sprints={getTfsSprints()}
        contrato={getTfsContrato()}
        etp={getTfsEtpUst()}
        stakeholders={getTfsStakeholders()}
        financeiro={getTfsFinanceiro()}
        // "Hoje" é o dia da extração: prazos e dias parados batem com o dado.
        hoje={atualizadoEm.slice(0, 10)}
        diasRetrato={diasDesde(atualizadoEm, new Date())}
        painel={painel}
      />
    </Suspense>
  );
}
