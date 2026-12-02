import type { Metadata } from "next";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { EmptyCard } from "@/components/ds/EmptyCard";
import {
  getCartasInventarioResumo,
  getCartasInventarioPorOrgao,
  getCartasInventarioRelacao,
  getCartasAtualizacoesPorAno,
  getCartasAtualizacoesDiarias,
  getDatasetUpdatedAt,
  getMatomoAcessosCartas,
  getMatomoAcessosAteQueda,
  getCensoTodos,
} from "@/lib/data";
import { cartasDosAcessos, type AcessoSlug } from "@/lib/acessos-cartas";
import { cruzarAcessosCenso } from "@/lib/acessos-censo";
import type { PeriodoFixo } from "@/lib/data";
import { ServicosClient } from "./ServicosClient";

export const metadata: Metadata = {
  title: "Carta de Serviços | SETDIG",
};

export default function ServicosPage() {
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
  const acessos = getMatomoAcessosCartas();
  const acessosGravados = Object.fromEntries(
    (["dia", "semana", "mes", "ano"] as PeriodoFixo[]).map((k) => [k, (acessos[k] ?? []).map((a): AcessoSlug => [a.slug, a.visitas])]),
  ) as Record<PeriodoFixo, AcessoSlug[]>;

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
