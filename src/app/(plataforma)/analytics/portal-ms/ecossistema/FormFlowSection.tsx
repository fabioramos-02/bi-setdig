"use client";

import { forwardRef, useMemo, useState } from "react";
import { DataTable, type Coluna } from "@/components/dashboard/DataTable";
import { opcoesComContagem, orgaosDaLista } from "@/lib/ecossistema";
import type { FormularioFormFlow } from "@/lib/data";
import { CatalogoAcordeao } from "./CatalogoAcordeao";
import { FiltrosCatalogo } from "./FiltrosCatalogo";

const link = { color: "var(--ds-color-primary-600)" } as const;

export const FormFlowSection = forwardRef<
  HTMLDetailsElement,
  { formularios: FormularioFormFlow[]; cartasDigitais: number; atualizadoEm: string | null }
>(function FormFlowSection({ formularios, cartasDigitais, atualizadoEm }, ref) {
  const [orgao, setOrgao] = useState("");
  const [busca, setBusca] = useState("");
  const orgaos = useMemo(() => orgaosDaLista(formularios.map((f) => f.orgaoSigla)), [formularios]);
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return formularios.filter((f) => (!orgao || f.orgaoSigla === orgao) && (!termo || f.titulo.toLowerCase().includes(termo)));
  }, [formularios, orgao, busca]);

  const colunas: Coluna<FormularioFormFlow>[] = [
    { key: "titulo", label: "Serviço", sortable: true, sortValue: (f) => f.titulo, render: (f) => f.titulo },
    { key: "orgao", label: "Órgão", sortable: true, sortValue: (f) => f.orgaoSigla, render: (f) => f.orgaoSigla },
    {
      key: "links",
      label: "Acesso",
      render: (f) => (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 whitespace-nowrap">
          <a href={f.linkFormulario} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={link}>
            Abrir formulário
          </a>
          {f.linkCarta ? (
            <a href={f.linkCarta} target="_blank" rel="noopener noreferrer" className="hover:underline" style={link}>
              Ver carta
            </a>
          ) : (
            <span className="bi-caption" style={{ color: "var(--ds-color-text-secondary)" }}>
              sem link da carta
            </span>
          )}
        </span>
      ),
    },
  ];

  return (
    <CatalogoAcordeao
      ref={ref}
      id="catalogo-formularios"
      titulo="Quais serviços têm formulário digital?"
      total={formularios.length}
      resumo={cartasDigitais > 0 ? `de ${cartasDigitais} serviços digitais cadastrados nas cartas` : "serviços com formulário publicado"}
      atualizadoEm={atualizadoEm}
      nota="Entram aqui as cartas de serviço ativas cujo botão de acesso abre um formulário no Meu Painel do portal."
    >
      <FiltrosCatalogo
        idBusca="busca-formularios"
        rotuloBusca="Buscar serviço"
        busca={busca}
        aoBuscar={setBusca}
        filtros={[
          {
            id: "filtro-orgao-formularios",
            rotulo: "Órgão",
            valor: orgao,
            rotuloTodos: "Todos",
            aoMudar: setOrgao,
            opcoes: opcoesComContagem(formularios.map((f) => f.orgaoSigla), orgaos),
          },
        ]}
        podeLimpar={!!orgao || !!busca.trim()}
        aoLimpar={() => {
          setOrgao("");
          setBusca("");
        }}
      />
      <DataTable columns={colunas} rows={filtrados} rowKey={(f) => f.linkFormulario} label="Serviços" />
    </CatalogoAcordeao>
  );
});
