"use client";

import { useMemo, useState } from "react";
import { Select } from "@/components/dashboard/Select";
import { MARCOS, ROTULO_FAIXA, type Faixa, type MarcoId, type MarcosOrgao } from "@/lib/rede";
import { LinkOrgao, MarcoChip, textoSecundario } from "./comum";

const FAIXAS: { id: Faixa | "empresas"; titulo: string; cor: string; texto: string }[] = [
  { id: "atencao", titulo: ROTULO_FAIXA.atencao, cor: "var(--ds-color-danger)", texto: "Faltam 3 marcos ou mais" },
  { id: "andamento", titulo: ROTULO_FAIXA.andamento, cor: "var(--ds-color-warning)", texto: "Faltam 1 ou 2 marcos" },
  { id: "completo", titulo: ROTULO_FAIXA.completo, cor: "var(--ds-color-success)", texto: "Todos os marcos cumpridos" },
  { id: "empresas", titulo: "Empresas públicas", cor: "var(--ds-color-border)", texto: "Indicação opcional, fora das contas" },
];

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function LinhaOrgao({ m, marcos }: { m: MarcosOrgao; marcos: typeof MARCOS }) {
  const comInfo = marcos.filter((x) => m.estados[x.id] !== "sem_info");
  const feitos = comInfo.filter((x) => m.estados[x.id] === "feito").length;
  return (
    <li className="grid gap-2 py-3 px-4 md:grid-cols-[13rem_1fr_auto] md:items-center md:gap-5" style={{ borderTop: "1px solid var(--ds-color-border)" }}>
      <div className="min-w-0">
        <LinkOrgao sigla={m.orgao.sigla} rotulo={m.orgao.rotulo} />
        <span className="block bi-caption truncate" style={textoSecundario} title={m.orgao.nome}>{m.orgao.nome}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {marcos.map((x) => <MarcoChip key={x.id} rotulo={x.curto} estado={m.estados[x.id]} />)}
      </div>
      <span className="bi-body-small tabular-nums whitespace-nowrap md:text-right" style={textoSecundario}>
        <strong style={{ color: "var(--ds-color-text-primary)" }}>{feitos}</strong> de {comInfo.length}
      </span>
    </li>
  );
}

/** Visão geral: órgãos em faixas (acordeão fechado) pelo que falta, com busca e filtro pelo marco pendente.
 * `marcos` visíveis exclui o que ainda não tem dado para nenhum órgão (ex.: encontros). */
export function VisaoGeral({ orgaos: todos, marcosVisiveis }: { orgaos: MarcosOrgao[]; marcosVisiveis: MarcoId[] }) {
  const marcos = MARCOS.filter((x) => marcosVisiveis.includes(x.id));
  const [busca, setBusca] = useState("");
  const [falta, setFalta] = useState("");
  const filtroAtivo = Boolean(busca.trim() || falta);
  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    return todos.filter(
      (m) =>
        (!t || normalizar(`${m.orgao.rotulo} ${m.orgao.sigla} ${m.orgao.nome}`).includes(t)) &&
        (!falta || m.estados[falta as MarcoId] === "falta"),
    );
  }, [todos, busca, falta]);
  const opcoesFalta = marcos
    .map((x) => ({ x, n: todos.filter((m) => !m.orgao.empresaPublica && m.estados[x.id] === "falta").length }))
    .filter(({ n }) => n > 0)
    .map(({ x, n }) => ({ value: x.id, label: `${x.rotulo} (${n})` }));
  const deFaixa = (id: Faixa | "empresas") =>
    filtrados.filter((m) => (id === "empresas" ? m.orgao.empresaPublica : !m.orgao.empresaPublica && m.faixa === id));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="ds-field flex-1 min-w-[12rem]" style={{ maxWidth: 320 }}>
          <span className="ds-field__label">Buscar órgão</span>
          <input type="search" className="ds-input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Sigla ou nome" />
        </label>
        <Select label="Falta" value={falta} onChange={setFalta} todosLabel="Qualquer marco" opcoes={opcoesFalta} maxWidth={300} />
      </div>

      <div className="flex flex-col gap-3">
        {FAIXAS.map((f) => {
          const lista = deFaixa(f.id);
          if (lista.length === 0) return null;
          return (
            <details
              key={`${f.id}-${filtroAtivo}`}
              open={filtroAtivo || undefined}
              className="faixa-rede print-expandir break-inside-avoid"
              style={{ border: "1px solid var(--ds-color-border)", borderLeft: `4px solid ${f.cor}`, borderRadius: "var(--ds-radius-md)", background: "var(--ds-color-background)" }}
            >
              <summary className="flex cursor-pointer select-none items-center gap-3 px-4 py-3 list-none">
                <span className="text-base font-bold" style={{ color: "var(--ds-color-text-primary)" }}>{f.titulo}</span>
                <span className="rounded-full px-2 text-sm font-bold tabular-nums" style={{ background: "var(--ds-color-background-muted)", color: f.id === "empresas" ? "var(--ds-color-text-secondary)" : f.cor }}>
                  {lista.length}
                </span>
                <span className="bi-caption hidden sm:inline" style={textoSecundario}>{f.texto}</span>
                <span aria-hidden className="material-icons faixa-rede__seta ml-auto" style={{ color: "var(--ds-color-primary-600)" }}>expand_more</span>
              </summary>
              <ul>{lista.map((m) => <LinhaOrgao key={m.orgao.sigla} m={m} marcos={marcos} />)}</ul>
            </details>
          );
        })}
        {filtrados.length === 0 && <p className="bi-body">Nenhum órgão corresponde aos filtros.</p>}
      </div>
    </div>
  );
}
