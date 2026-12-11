import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { calcularMatchRateMapa } from "@/lib/server/geo-match";
import { PortalMsClient } from "./PortalMsClient";
import { eventosPerfil, porCampo, porPeriodoFixo, relatorioPortalMs, visitasDiarias } from "@/lib/server/matomo-live";
import { getPortalUnicoAplicacoesRelacao, getDatasetUpdatedAt, type CartaRelacao } from "@/lib/data";
import { formulariosDasCartas } from "@/lib/ecossistema";
import { consultadoEm } from "@/lib/server/cache";
import { portalUnicoBanco, relacaoCartasOuVazia } from "@/lib/server/bancos-live";

export const metadata: Metadata = {
  title: "Portal Único EDS | SETDIG",
};

// Acessos buscados ao vivo a cada visita (com cache de 15 min em memória).
export const dynamic = "force-dynamic";

async function buscarAcessos(inventario: CartaRelacao[]) {
  try {
    const [diarias, relatorio, eventos] = await Promise.all([
      visitasDiarias(),
      porPeriodoFixo((inicio, fim) => relatorioPortalMs(inicio, fim, inventario)),
      porPeriodoFixo(eventosPerfil),
    ]);
    return { diarias, relatorio, eventos };
  } catch (exc) {
    console.error("[portal-ms] Matomo indisponível:", exc);
    return null;
  }
}

export default async function AnalyticsPortalMsPage() {
  const inventarioCartas = await relacaoCartasOuVazia();
  const [acessos, portalUnico] = await Promise.all([
    buscarAcessos(inventarioCartas),
    // Logins e sistemas integrados: banco fora do ar = cards sem esses números.
    portalUnicoBanco().catch((exc) => (console.error("[portal-ms] banco do Portal Único indisponível:", exc), null)),
  ]);
  const portalUnicoAplicacoesRelacao = getPortalUnicoAplicacoesRelacao();
  const formulariosFormFlow = formulariosDasCartas(inventarioCartas);
  // Data da última atualização de cada catálogo da aba Ecossistema Digital.
  const atualizacoesEcossistema = {
    sistemas: getDatasetUpdatedAt("portal-unico", "aplicacoes-oauth-relacao"),
    assinador: portalUnico ? portalUnico.cadastros.referencia : null,
    formularios: consultadoEm("db-cartas")?.toISOString() ?? null,
  };

  if (!acessos || acessos.diarias.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Portal Único EDS" />
        <main className="flex-1 p-6">
          <EmptyCard message="Não foi possível buscar os acessos ao Portal agora. Tente de novo em alguns minutos." />
        </main>
      </div>
    );
  }
  const { diarias, relatorio } = acessos;
  const cidades = porCampo(relatorio, "geografia");

  // Taxa de match cidade x geojson — decide se o mapa vira ChoroplethMap ou cai
  // pra BarChart. Calculada uma vez sobre o mês corrente e NÃO reindexada por
  // período: os rótulos de cidade do Matomo têm formato estável (o conjunto de
  // municípios que casa com o geojson não muda entre dia/semana/mês/ano), então
  // o matchRate é praticamente constante — não vale plumbar o geojson pro client
  // só pra recalcular o mesmo ~valor. ponytail: se algum dia um período trouxer
  // rótulos de cidade em formato diferente, passar o set do geojson ao client.
  const matchRate = calcularMatchRateMapa(cidades.mes);

  return (
    <PortalMsClient
      diarias={diarias}
      navegadores={porCampo(relatorio, "navegadores")}
      dispositivos={porCampo(relatorio, "dispositivos")}
      horarios={porCampo(relatorio, "horarios")}
      cidades={cidades}
      paginas={porCampo(relatorio, "paginas")}
      busca={porCampo(relatorio, "busca")}
      buscaTotal={porCampo(relatorio, "buscaTotal")}
      matchRate={matchRate}
      perfil={porCampo(relatorio, "perfil")}
      servicosMaisAcessados={porCampo(relatorio, "servicosMaisAcessados")}
      demandaPorOrgao={porCampo(relatorio, "demandaPorOrgao")}
      portasEntrada={porCampo(relatorio, "portasEntrada")}
      fugaHub={porCampo(relatorio, "fugaHub")}
      inventarioCartas={inventarioCartas}
      portalUnicoCadastros={portalUnico?.cadastros ?? null}
      portalUnicoAplicacoesOauth={portalUnico?.aplicacoesOauth ?? null}
      portalUnicoAplicacoesRelacao={portalUnicoAplicacoesRelacao}
      sistemasComAssinador={portalUnico?.sistemasAssinador ?? []}
      formulariosFormFlow={formulariosFormFlow}
      eventosPerfil={acessos.eventos}
      atualizacoesEcossistema={atualizacoesEcossistema}
    />
  );
}
