import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import { calcularMatchRateMapa } from "@/lib/server/geo-match";
import { PortalMsClient } from "./PortalMsClient";
import {
  getMatomoVisitasDiarias,
  getMatomoGeografia,
  getMatomoNavegadores,
  getMatomoDispositivos,
  getMatomoHorarios,
  getMatomoPaginas,
  getMatomoBusca,
  getMatomoBuscaTotal,
  getMatomoPerfilFiltro,
  getMatomoServicosMaisAcessados,
  getMatomoDemandaPorOrgao,
  getMatomoPortasEntrada,
  getMatomoFugaHub,
  getCartasInventarioRelacao,
  getPortalUnicoCadastros,
  getPortalUnicoAplicacoesOauth,
  getPortalUnicoAplicacoesRelacao,
  getSistemasComAssinador,
  getFormulariosFormFlow,
  getMatomoEventosNavegacaoPerfil,
  getDatasetUpdatedAt,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Portal Único EDS | SETDIG",
};

export default function AnalyticsPortalMsPage() {
  const diarias = getMatomoVisitasDiarias();
  const cidades = getMatomoGeografia();
  const navegadores = getMatomoNavegadores();
  const dispositivos = getMatomoDispositivos();
  const horarios = getMatomoHorarios();
  const paginas = getMatomoPaginas();
  const busca = getMatomoBusca();
  const buscaTotal = getMatomoBuscaTotal();
  const perfil = getMatomoPerfilFiltro();
  const servicosMaisAcessados = getMatomoServicosMaisAcessados();
  const demandaPorOrgao = getMatomoDemandaPorOrgao();
  const portasEntrada = getMatomoPortasEntrada();
  const fugaHub = getMatomoFugaHub();
  const inventarioCartas = getCartasInventarioRelacao();
  const portalUnicoCadastros = getPortalUnicoCadastros();
  const portalUnicoAplicacoesOauth = getPortalUnicoAplicacoesOauth();
  const portalUnicoAplicacoesRelacao = getPortalUnicoAplicacoesRelacao();
  const sistemasComAssinador = getSistemasComAssinador();
  const formulariosFormFlow = getFormulariosFormFlow();
  const eventosPerfil = getMatomoEventosNavegacaoPerfil();
  // Data da última atualização de cada catálogo da aba Ecossistema Digital.
  const atualizacoesEcossistema = {
    sistemas: getDatasetUpdatedAt("portal-unico", "aplicacoes-oauth-relacao"),
    assinador: getDatasetUpdatedAt("portal-unico", "sistemas-assinador"),
    formularios: getDatasetUpdatedAt("cartas", "inventario-relacao"),
  };

  if (diarias.length === 0) {
    return (
      <div className="flex flex-col flex-1">
        <ContentTopBar title="Portal Único EDS" />
        <main className="flex-1 p-6">
          <EmptyCard message="Ainda não há dados disponíveis aqui." />
        </main>
      </div>
    );
  }

  // Taxa de match cidade x geojson — decide se o mapa vira ChoroplethMap ou cai
  // pra BarChart. Calculada uma vez sobre o snapshot "mês" e NÃO reindexada por
  // período: os rótulos de cidade do Matomo têm formato estável (o conjunto de
  // municípios que casa com o geojson não muda entre dia/semana/mês/ano), então
  // o matchRate é praticamente constante — não vale plumbar o geojson pro client
  // só pra recalcular o mesmo ~valor. ponytail: se algum dia um período trouxer
  // rótulos de cidade em formato diferente, passar o set do geojson ao client.
  const matchRate = calcularMatchRateMapa(cidades.mes);

  return (
    <PortalMsClient
      diarias={diarias}
      navegadores={navegadores}
      dispositivos={dispositivos}
      horarios={horarios}
      cidades={cidades}
      paginas={paginas}
      busca={busca}
      buscaTotal={buscaTotal}
      matchRate={matchRate}
      perfil={perfil}
      servicosMaisAcessados={servicosMaisAcessados}
      demandaPorOrgao={demandaPorOrgao}
      portasEntrada={portasEntrada}
      fugaHub={fugaHub}
      inventarioCartas={inventarioCartas}
      portalUnicoCadastros={portalUnicoCadastros}
      portalUnicoAplicacoesOauth={portalUnicoAplicacoesOauth}
      portalUnicoAplicacoesRelacao={portalUnicoAplicacoesRelacao}
      sistemasComAssinador={sistemasComAssinador}
      formulariosFormFlow={formulariosFormFlow}
      eventosPerfil={eventosPerfil}
      atualizacoesEcossistema={atualizacoesEcossistema}
    />
  );
}
