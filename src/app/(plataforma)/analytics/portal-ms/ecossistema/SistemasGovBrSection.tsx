"use client";

import { forwardRef, useMemo, useState } from "react";
import { DataTable, type Coluna } from "@/components/dashboard/DataTable";
import { opcoesComContagem, orgaoDoNome, orgaosDaLista } from "@/lib/ecossistema";
import type { AmbienteAplicacao, PortalUnicoAplicacaoRelacao } from "@/lib/data";
import { CatalogoAcordeao } from "./CatalogoAcordeao";
import { FiltrosCatalogo } from "./FiltrosCatalogo";

export const ROTULO_AMBIENTE: Record<AmbienteAplicacao, string> = {
  prod: "Produção",
  hom: "Homologação",
  dev: "Em teste",
};
const COR_AMBIENTE: Record<AmbienteAplicacao, string> = {
  prod: "var(--ds-color-success)",
  hom: "var(--ds-color-warning)",
  dev: "var(--ds-color-text-muted)",
};
/** A lista abre só com o que o cidadão já usa; homologação e teste a um clique. */
const AMBIENTE_PADRAO: AmbienteAplicacao = "prod";

type Linha = PortalUnicoAplicacaoRelacao & { orgao: string };

export const SistemasGovBrSection = forwardRef<
  HTMLDetailsElement,
  {
    sistemas: PortalUnicoAplicacaoRelacao[];
    contagem: Record<AmbienteAplicacao, number>;
    siglas: Set<string>;
    atualizadoEm: string | null;
  }
>(function SistemasGovBrSection({ sistemas, contagem, siglas, atualizadoEm }, ref) {
  const [ambiente, setAmbiente] = useState<string>(AMBIENTE_PADRAO);
  const [orgao, setOrgao] = useState("");
  const [busca, setBusca] = useState("");
  const linhas = useMemo<Linha[]>(() => sistemas.map((s) => ({ ...s, orgao: orgaoDoNome(s.titulo, siglas) })), [sistemas, siglas]);
  const orgaos = useMemo(() => orgaosDaLista(linhas.map((l) => l.orgao)), [linhas]);
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return linhas.filter(
      (l) =>
        (!ambiente || l.ambiente === ambiente) &&
        (!orgao || l.orgao === orgao) &&
        (!termo || l.titulo.toLowerCase().includes(termo)),
    );
  }, [linhas, ambiente, orgao, busca]);

  const colunas: Coluna<Linha>[] = [
    { key: "titulo", label: "Sistema", sortable: true, sortValue: (l) => l.titulo, render: (l) => l.titulo },
    { key: "orgao", label: "Órgão", sortable: true, sortValue: (l) => l.orgao, render: (l) => l.orgao },
    {
      key: "ambiente",
      label: "Ambiente",
      sortable: true,
      sortValue: (l) => l.ambiente,
      render: (l) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: "50%", background: COR_AMBIENTE[l.ambiente] }} />
          {ROTULO_AMBIENTE[l.ambiente]}
        </span>
      ),
    },
  ];

  return (
    <CatalogoAcordeao
      ref={ref}
      id="catalogo-login-govbr"
      titulo="Quais sistemas usam o login Gov.BR?"
      total={sistemas.length}
      resumo={`${contagem.prod} em produção, ${contagem.hom} em homologação, ${contagem.dev} em teste`}
      atualizadoEm={atualizadoEm}
      nota="O órgão é identificado pela sigla no nome do sistema; sem sigla, aparece como “Não identificado”."
    >
      <FiltrosCatalogo
        idBusca="busca-login-govbr"
        rotuloBusca="Buscar sistema"
        busca={busca}
        aoBuscar={setBusca}
        filtros={[
          {
            id: "filtro-ambiente-govbr",
            rotulo: "Ambiente",
            valor: ambiente,
            rotuloTodos: `Todos (${sistemas.length})`,
            aoMudar: setAmbiente,
            opcoes: (["prod", "hom", "dev"] as const).map((a) => ({ valor: a, rotulo: `${ROTULO_AMBIENTE[a]} (${contagem[a]})` })),
          },
          {
            id: "filtro-orgao-govbr",
            rotulo: "Órgão",
            valor: orgao,
            rotuloTodos: "Todos",
            aoMudar: setOrgao,
            opcoes: opcoesComContagem(linhas.map((l) => l.orgao), orgaos),
          },
        ]}
        podeLimpar={ambiente !== AMBIENTE_PADRAO || !!orgao || !!busca.trim()}
        aoLimpar={() => {
          setAmbiente(AMBIENTE_PADRAO);
          setOrgao("");
          setBusca("");
        }}
      />
      <p className="bi-caption mb-2" aria-live="polite" style={{ color: "var(--ds-color-text-secondary)" }}>
        Mostrando {filtradas.length} de {sistemas.length} sistemas
        {ambiente ? ` (${ROTULO_AMBIENTE[ambiente as AmbienteAplicacao].toLowerCase()})` : ""}.
      </p>
      <DataTable columns={colunas} rows={filtradas} rowKey={(l) => l.titulo} label="Sistemas" />
    </CatalogoAcordeao>
  );
});
