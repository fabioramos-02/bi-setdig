import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { getCensoTodos } from "@/lib/data";
import { cartasDosAcessos, type AcessoSlug } from "@/lib/acessos-cartas";
import { cruzarAcessosCenso } from "@/lib/acessos-censo";
import type { PeriodoFixo } from "@/lib/data";
import { acessosAteQueda, acessosPorCarta, porPeriodoFixo } from "@/lib/server/matomo-live";
import { inventarioCartas } from "@/lib/server/bancos-live";
import { ServicosClient } from "./ServicosClient";

// Cartas e acessos buscados ao vivo a cada visita (cache de 15 min em memória).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Carta de Serviços | SETDIG",
};

export default async function ServicosPage() {
  const inventario = await inventarioCartas().catch((exc) => {
    console.error("[servicos] banco das cartas indisponível:", exc);
    return null;
  });

  if (!inventario) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Carta de Serviços" />
        <main className="flex-1 p-6">
          <EmptyCard message="Não foi possível buscar as cartas de serviço agora. Tente de novo em alguns minutos." />
        </main>
      </div>
    );
  }

  const { resumo, porOrgao: orgaos, relacao } = inventario;

  // Só [slug, visitas] vai ao navegador: título, órgão e setor vêm da relação.
  // Matomo fora do ar: null, e o navegador tenta de novo pela rota ao vivo.
  const acessosGravados: Record<PeriodoFixo, AcessoSlug[]> | null = await porPeriodoFixo((inicio, fim) =>
    acessosPorCarta(inicio, fim, relacao),
  ).catch((exc) => {
    console.error("[servicos] Matomo indisponível:", exc);
    return null;
  });

  // Matomo fora do ar: o cruzamento com o censo fica sem acessos.
  const ateQueda = await acessosAteQueda(relacao).catch((exc) => {
    console.error("[servicos] acessos até 21/10 indisponíveis:", exc);
    return [];
  });
  const cartasAteQueda = cartasDosAcessos(ateQueda, relacao);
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
        porAno: inventario.atualizacoesPorAno,
        porDia: inventario.atualizacoesDiarias,
        atualizadoEm: inventario.consultadoEm,
      }}
    />
  );
}
