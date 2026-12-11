import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import {
  getCartasAtualizacoesDiarias,
  getCartasAtualizacoesPorAno,
  getCartasInventarioPorOrgao,
  getCartasInventarioRelacao,
  getCartasInventarioResumo,
  getCensoTodos,
  getDatasetUpdatedAt,
  getMatomoAcessosAteQueda,
} from "@/lib/data";
import { cartasDosAcessos, type AcessoSlug } from "@/lib/acessos-cartas";
import { cruzarAcessosCenso } from "@/lib/acessos-censo";
import type { PeriodoFixo } from "@/lib/data";
import { acessosPorCarta, porPeriodoFixo } from "@/lib/server/matomo-live";
import { ServicosClient } from "./ServicosClient";

// Cartas fixas (datasets/cartas); acessos buscados ao vivo a cada visita (cache de 15 min em memória).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Carta de Serviços | SETDIG",
};

export default async function ServicosPage() {
  const resumo = getCartasInventarioResumo();
  const orgaos = getCartasInventarioPorOrgao();
  const relacao = getCartasInventarioRelacao();

  if (!resumo) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Carta de Serviços" />
        <main className="flex-1 p-6">
          <EmptyCard message="Ainda não há dados disponíveis aqui." />
        </main>
      </div>
    );
  }

  // Só [slug, visitas] vai ao navegador: título, órgão e setor vêm da relação.
  // Matomo fora do ar: null, e o navegador tenta de novo pela rota ao vivo.
  const acessosGravados: Record<PeriodoFixo, AcessoSlug[]> | null = await porPeriodoFixo((inicio, fim) =>
    acessosPorCarta(inicio, fim, relacao),
  ).catch((exc) => {
    console.error("[servicos] Matomo indisponível:", exc);
    return null;
  });

  const cartasAteQueda = cartasDosAcessos(getMatomoAcessosAteQueda().map((a): AcessoSlug => [a.slug, a.visitas]), relacao);
  const acessosCenso = {
    linhas: cruzarAcessosCenso(cartasAteQueda, getCensoTodos(), new Map(orgaos.map((o) => [o.orgaoSigla, o.ativos]))),
    porCarta: cartasAteQueda,
  };

  return (
    <ServicosClient
      acessosCenso={acessosCenso}
      resumo={resumo}
      orgaos={orgaos}
      relacao={relacao}
      acessosGravados={acessosGravados}
      atualizacoes={{
        porAno: getCartasAtualizacoesPorAno(),
        porDia: getCartasAtualizacoesDiarias(),
        atualizadoEm: getDatasetUpdatedAt("cartas", "atualizacoes-por-ano"),
      }}
    />
  );
}
