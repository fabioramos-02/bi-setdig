import type { Metadata } from "next";
import { MsDigitalClient } from "./MsDigitalClient";
import {
  getAppCatalogoServicos,
  getAppCategoriaOrgaos,
  getCartasInventarioRelacao,
} from "@/lib/data";
import { contasMsDigital, portalUnicoBanco } from "@/lib/server/bancos-live";
import { resumoCatalogo, porCategoria } from "@/lib/catalogo-app";
import { porCampo, porPeriodoFixo, relatorioPortalMs, visitasDiarias } from "@/lib/server/matomo-live";
import { frequenciaAcesso, msDigitalPorPeriodo } from "@/lib/server/ga4-live";
import { consultadoEm } from "@/lib/server/cache";

/** Uso do app (GA4). Fora do ar: null, e a página avisa. */
async function buscarApp() {
  try {
    const [relatorio, frequencia] = await Promise.all([msDigitalPorPeriodo(), frequenciaAcesso()]);
    return { relatorio, frequencia, frequenciaEm: consultadoEm("ga4-frequencia")?.toISOString() ?? null };
  } catch (exc) {
    console.error("[ms-digital] GA4 indisponível:", exc);
    return null;
  }
}

// Dados buscados ao vivo a cada visita (cache de 15 min em memória).
export const dynamic = "force-dynamic";

const VAZIO = { dia: [], semana: [], mes: [], ano: [] };
const SEM_APP = { visaoGeral: [], plataforma: [], servicos: [], funil: [], horarios: [], geografia: [] };

/** Acessos ao Portal para a aba App × Portal. Matomo fora do ar: aba fica sem o lado do Portal. */
async function buscarPortal() {
  try {
    const inventario = getCartasInventarioRelacao();
    const [diarias, relatorio] = await Promise.all([
      visitasDiarias(),
      porPeriodoFixo((inicio, fim) => relatorioPortalMs(inicio, fim, inventario)),
    ]);
    return {
      diarias,
      dispositivos: porCampo(relatorio, "dispositivos"),
      servicosMaisAcessados: porCampo(relatorio, "servicosMaisAcessados"),
    };
  } catch (exc) {
    console.error("[ms-digital] Matomo indisponível:", exc);
    return { diarias: [], dispositivos: VAZIO, servicosMaisAcessados: VAZIO };
  }
}

export const metadata: Metadata = {
  title: "MS Digital | SETDIG",
};

export default async function AnalyticsMsDigitalPage() {
  // Cross-BI: dados do portal web (Matomo) pra comparar canais na aba "App × Portal".
  const [app, portal, contas, portalUnico] = await Promise.all([
    buscarApp(),
    buscarPortal(),
    // Cadastro do app (aba Contas) e logins do Portal Único: banco fora do ar = aba sem esses números.
    contasMsDigital().catch((exc) => (console.error("[ms-digital] banco do app indisponível:", exc), null)),
    portalUnicoBanco().catch((exc) => (console.error("[ms-digital] banco do Portal Único indisponível:", exc), null)),
  ]);
  // Catálogo de serviços do app (nativo × web) — estático, da planilha.
  const catalogo = getAppCatalogoServicos();
  const categoriaOrgaos = getAppCategoriaOrgaos();

  // Uso do app fora do ar: a página abre com o resto (catálogo, contas) e só as abas do app avisam.
  const relatorio = app?.relatorio ?? { dia: SEM_APP, semana: SEM_APP, mes: SEM_APP, ano: SEM_APP };

  return (
    <MsDigitalClient
      visaoGeral={porCampo(relatorio, "visaoGeral")}
      plataforma={porCampo(relatorio, "plataforma")}
      servicos={porCampo(relatorio, "servicos")}
      funil={porCampo(relatorio, "funil")}
      horarios={porCampo(relatorio, "horarios")}
      portalDiarias={portal.diarias}
      portalDispositivos={portal.dispositivos}
      portalServicosMaisAcessados={portal.servicosMaisAcessados}
      catalogo={catalogo}
      catalogoResumo={resumoCatalogo(catalogo)}
      catalogoCategorias={porCategoria(catalogo)}
      categoriaOrgaos={categoriaOrgaos}
      contasResumo={contas?.resumo ?? null}
      contasPorAno={contas?.porAno ?? []}
      contasPorFaixaEtaria={contas?.porFaixaEtaria ?? []}
      contasPorCidade={contas?.porCidade ?? []}
      faixasDeAcesso={contas?.faixasDeAcesso ?? []}
      snapshotAtualizadoEm={contas?.consultadoEm ?? null}
      tipoLogin={contas?.tipoLogin ?? []}
      faixasDeAcessoPorTipo={contas?.faixasDeAcessoPorTipo ?? []}
      frequenciaAcesso={app?.frequencia ?? null}
      snapshotFrequenciaEm={app?.frequenciaEm ?? null}
      geografiaGa4={porCampo(relatorio, "geografia")}
      portalUnicoCadastros={portalUnico?.cadastros ?? null}
      appDisponivel={app !== null}
    />
  );
}
