"use client";

import { forwardRef, useMemo, useState } from "react";
import { DataTable, type Coluna } from "@/components/dashboard/DataTable";
import { opcoesComContagem, orgaoDoNome, orgaosDaLista } from "@/lib/ecossistema";
import type { SistemaComAssinador } from "@/lib/data";
import { CatalogoAcordeao } from "./CatalogoAcordeao";
import { FiltrosCatalogo } from "./FiltrosCatalogo";

type Linha = SistemaComAssinador & { orgao: string; endereco: string };

export const AssinadorSection = forwardRef<
  HTMLDetailsElement,
  { sistemas: SistemaComAssinador[]; totalLogin: number; siglas: Set<string>; atualizadoEm: string | null }
>(function AssinadorSection({ sistemas, totalLogin, siglas, atualizadoEm }, ref) {
  const [orgao, setOrgao] = useState("");
  const [busca, setBusca] = useState("");
  const linhas = useMemo<Linha[]>(
    () => sistemas.map((s) => ({ ...s, orgao: orgaoDoNome(s.nome, siglas), endereco: hostDe(s.callback) })),
    [sistemas, siglas],
  );
  const orgaos = useMemo(() => orgaosDaLista(linhas.map((l) => l.orgao)), [linhas]);
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return linhas.filter(
      (l) =>
        (!orgao || l.orgao === orgao) &&
        (!termo || l.nome.toLowerCase().includes(termo) || l.endereco.toLowerCase().includes(termo)),
    );
  }, [linhas, orgao, busca]);

  const colunas: Coluna<Linha>[] = [
    { key: "nome", label: "Sistema", sortable: true, sortValue: (l) => l.nome, render: (l) => l.nome },
    { key: "orgao", label: "Órgão", sortable: true, sortValue: (l) => l.orgao, render: (l) => l.orgao },
    {
      key: "endereco",
      label: "Endereço do sistema",
      sortable: true,
      sortValue: (l) => l.endereco,
      render: (l) => (
        <a href={l.callback} target="_blank" rel="noopener noreferrer" className="hover:underline" title={l.callback} style={{ color: "var(--ds-color-primary-600)" }}>
          {l.endereco}
        </a>
      ),
    },
  ];

  return (
    <CatalogoAcordeao
      ref={ref}
      id="catalogo-assinatura-govbr"
      titulo="Quais sistemas usam a assinatura Gov.BR?"
      total={sistemas.length}
      resumo={totalLogin > 0 ? `de ${totalLogin} sistemas com login Gov.BR` : "assinam documentos pelo Portal Único"}
      atualizadoEm={atualizadoEm}
      nota="O órgão é identificado pela sigla no nome do sistema."
    >
      <FiltrosCatalogo
        idBusca="busca-assinatura-govbr"
        rotuloBusca="Buscar sistema ou endereço"
        busca={busca}
        aoBuscar={setBusca}
        filtros={[
          {
            id: "filtro-orgao-assinatura",
            rotulo: "Órgão",
            valor: orgao,
            rotuloTodos: "Todos",
            aoMudar: setOrgao,
            opcoes: opcoesComContagem(linhas.map((l) => l.orgao), orgaos),
          },
        ]}
        podeLimpar={!!orgao || !!busca.trim()}
        aoLimpar={() => {
          setOrgao("");
          setBusca("");
        }}
      />
      <DataTable columns={colunas} rows={filtradas} rowKey={(l) => `${l.appId}`} label="Sistemas" />
    </CatalogoAcordeao>
  );
});

function hostDe(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
