import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { getTfsContrato, getTfsEtpUst, getTfsFinanceiro, getTfsStakeholders } from "@/lib/data";
import { backlogTfs } from "@/lib/server/tfs-live";
import { ProjetoXviaClient } from "./ProjetoXviaClient";

export const metadata: Metadata = {
  title: "Relatório X-VIA | SETDIG",
  // Gestão interna do contrato (pendências, UST, valores): fora de buscadores,
  // do sitemap e do índice em markdown do proxy.
  robots: { index: false, follow: false },
};

// Backlog buscado ao vivo no TFS a cada visita (cache de 15 min em memória).
export const dynamic = "force-dynamic";

export default async function ProjetoXviaPage() {
  const tfs = await backlogTfs();

  if (!tfs || tfs.itens.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Relatório X-VIA" />
        <main className="flex-1 p-6">
          <EmptyCard message="Não foi possível buscar o backlog no TFS agora. Tente de novo em alguns minutos." />
        </main>
      </div>
    );
  }

  const painel = { widgets: tfs.painel, atualizadoEm: tfs.consultadoEm, diasSemAtualizar: 0 };

  return (
    // Filtros ficam na URL (useSearchParams) — exige Suspense.
    <Suspense>
      <ProjetoXviaClient
        itens={tfs.itens}
        sprints={tfs.sprints}
        contrato={getTfsContrato()}
        etp={getTfsEtpUst()}
        stakeholders={getTfsStakeholders()}
        financeiro={getTfsFinanceiro()}
        // "Hoje" é o dia da consulta: prazos e dias parados batem com o dado.
        hoje={tfs.consultadoEm.slice(0, 10)}
        diasRetrato={0}
        painel={painel}
      />
    </Suspense>
  );
}
