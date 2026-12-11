import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { avaliacaoCartas, relacaoCartasOuVazia } from "@/lib/server/bancos-live";
import { QualidadeClient } from "./QualidadeClient";

export const metadata: Metadata = {
  title: "Avaliação sobre a carta de serviço | SETDIG",
};

// Buscado ao vivo no banco das cartas a cada visita (cache de 15 min em memória).
export const dynamic = "force-dynamic";

export default async function QualidadePage() {
  const [avaliacao, cartas] = await Promise.all([
    avaliacaoCartas().catch((exc) => {
      console.error("[avaliacao-carta] banco indisponível:", exc);
      return null;
    }),
    relacaoCartasOuVazia(),
  ]);

  const servicoToLinkInfo: Record<string, { slug: string; categoria: string }> = {};
  for (const c of cartas) {
    if (c.titulo && c.slug) {
      servicoToLinkInfo[c.titulo] = { slug: c.slug, categoria: c.categoria || "servicos" };
    }
  }

  if (!avaliacao) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Avaliação sobre a carta de serviço" />
        <main className="flex-1 p-6">
          <EmptyCard message="Não foi possível buscar as avaliações agora. Tente de novo em alguns minutos." />
        </main>
      </div>
    );
  }

  return (
    // useSearchParams (filtro de órgão) exige Suspense — ver QualidadeClient.
    <Suspense>
      <QualidadeClient
        resumo={avaliacao.errosResumo}
        porOrgao={avaliacao.errosPorOrgao}
        evolucaoMensal={avaliacao.errosEvolucaoMensal}
        relacao={avaliacao.errosRelacao}
        percepcao={avaliacao.percepcaoResumo}
        percepcaoPorOrgao={avaliacao.percepcaoPorOrgao}
        servicoToLinkInfo={servicoToLinkInfo}
      />
    </Suspense>
  );
}
