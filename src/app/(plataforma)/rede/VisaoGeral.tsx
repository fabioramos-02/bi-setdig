"use client";

import { useMemo, useState } from "react";
import { Select } from "@/components/dashboard/Select";
import { MARCOS, ROTULO_FAIXA, ROTULO_LOGIN, type Faixa, type MarcoId, type MarcosOrgao } from "@/lib/rede";
import { ESTADO, LinkOrgao, textoSecundario } from "./comum";

const FAIXAS: { id: Faixa; cor: string; texto: string }[] = [
  { id: "atencao", cor: "var(--ds-color-danger)", texto: "Faltam 3 marcos ou mais." },
  { id: "andamento", cor: "var(--ds-color-warning)", texto: "Faltam 1 ou 2 marcos." },
  { id: "completo", cor: "var(--ds-color-success)", texto: "Todos os marcos com informação foram cumpridos." },
];

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Régua de 7 segmentos, um por marco, na ordem de MARCOS. */
function Regua({ m }: { m: MarcosOrgao }) {
  return (
    <span className="flex gap-1" role="img" aria-label={MARCOS.map((x) => `${x.rotulo}: ${ESTADO[m.estados[x.id]].rotulo}`).join("; ")}>
      {MARCOS.map((x) => {
        const e = m.estados[x.id];
        return (
          <span
            key={x.id}
            title={`${x.rotulo}: ${ESTADO[e].rotulo}`}
            className="h-2.5 flex-1 rounded-full"
            style={{
              minWidth: 14,
              background: e === "feito" ? "var(--ds-color-primary-600)" : e === "andamento" ? "var(--ds-color-warning)" : "var(--ds-color-background-muted)",
              border: e === "falta" ? "1px solid var(--ds-color-danger)" : e === "sem_info" ? "1px dashed var(--ds-color-border)" : "none",
            }}
          />
        );
      })}
    </span>
  );
}

function rotulos(m: MarcosOrgao, estado: "falta" | "andamento"): string[] {
  return MARCOS.filter((x) => m.estados[x.id] === estado).map((x) =>
    x.id === "login" && estado === "andamento" ? `${x.rotulo} (${ROTULO_LOGIN[m.login].toLowerCase()})` : x.rotulo,
  );
}

function LinhaOrgao({ m }: { m: MarcosOrgao }) {
  const falta = rotulos(m, "falta");
  const andamento = rotulos(m, "andamento");
  const comInfo = MARCOS.filter((x) => m.estados[x.id] !== "sem_info").length;
  return (
    <li className="grid gap-2 py-3 px-4 sm:grid-cols-[minmax(0,15rem)_minmax(9rem,13rem)_1fr] sm:items-center sm:gap-6" style={{ borderTop: "1px solid var(--ds-color-border)" }}>
      <div className="min-w-0">
        <LinkOrgao sigla={m.orgao.sigla} rotulo={m.orgao.rotulo} />
        <span className="block bi-caption truncate" style={textoSecundario} title={m.orgao.nome}>{m.orgao.nome}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex-1"><Regua m={m} /></span>
        <span className="bi-body-small tabular-nums whitespace-nowrap" style={textoSecundario}>{m.cumpridos} de {comInfo}</span>
      </div>
      <div className="bi-body-small">
        {falta.length > 0 ? (
          <p><strong style={{ color: "var(--ds-color-danger)" }}>Falta:</strong> {falta.join(" · ")}</p>
        ) : (
          <p style={{ color: "var(--ds-color-success)" }}><strong>Nada pendente</strong></p>
        )}
        {andamento.length > 0 && <p style={textoSecundario}><strong>Em andamento:</strong> {andamento.join(" · ")}</p>}
      </div>
    </li>
  );
}

/** Visão geral: órgãos em faixas pelo que falta, com busca e filtro pelo marco pendente. */
export function VisaoGeral({ marcos, semInfo }: { marcos: MarcosOrgao[]; semInfo: string[] }) {
  const [busca, setBusca] = useState("");
  const [falta, setFalta] = useState("");
  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    return marcos.filter(
      (m) =>
        (!t || normalizar(`${m.orgao.rotulo} ${m.orgao.sigla} ${m.orgao.nome}`).includes(t)) &&
        (!falta || m.estados[falta as MarcoId] === "falta"),
    );
  }, [marcos, busca, falta]);
  const orgaos = filtrados.filter((m) => !m.orgao.empresaPublica);
  const empresas = filtrados.filter((m) => m.orgao.empresaPublica);
  const opcoesFalta = MARCOS.filter((x) => marcos.some((m) => m.estados[x.id] === "falta")).map((x) => ({
    value: x.id,
    label: `${x.rotulo} (${marcos.filter((m) => !m.orgao.empresaPublica && m.estados[x.id] === "falta").length})`,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="ds-field flex-1 min-w-[12rem]" style={{ maxWidth: 320 }}>
          <span className="ds-field__label">Buscar órgão</span>
          <input type="search" className="ds-input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Sigla ou nome" />
        </label>
        <Select label="Falta" value={falta} onChange={setFalta} todosLabel="Qualquer marco" opcoes={opcoesFalta} maxWidth={300} />
        <span className="bi-caption pb-2" aria-live="polite" style={textoSecundario}>{orgaos.length} órgãos</span>
      </div>
      {semInfo.length > 0 && (
        <p className="bi-body-small rounded px-3 py-2" style={{ background: "var(--ds-color-background-muted)", ...textoSecundario }}>
          Ainda sem informação para nenhum órgão: <strong>{semInfo.join(" e ")}</strong>. Esses marcos ficam tracejados e não contam como falta.
        </p>
      )}

      {FAIXAS.map((f) => {
        const lista = orgaos.filter((m) => m.faixa === f.id);
        if (lista.length === 0) return null;
        return (
          <section key={f.id} className="break-inside-avoid" style={{ border: "1px solid var(--ds-color-border)", borderLeft: `4px solid ${f.cor}`, borderRadius: "var(--ds-radius-md)", background: "var(--ds-color-background)" }}>
            <header className="flex flex-wrap items-baseline gap-x-3 px-4 py-3">
              <h3 className="bi-heading-4" style={{ color: "var(--ds-color-text-primary)" }}>
                {ROTULO_FAIXA[f.id]} <span className="tabular-nums" style={{ color: f.cor }}>{lista.length}</span>
              </h3>
              <span className="bi-caption" style={textoSecundario}>{f.texto}</span>
            </header>
            <ul>{lista.map((m) => <LinhaOrgao key={m.orgao.sigla} m={m} />)}</ul>
          </section>
        );
      })}

      {empresas.length > 0 && (
        <section style={{ border: "1px dashed var(--ds-color-border)", borderRadius: "var(--ds-radius-md)" }}>
          <header className="px-4 py-3">
            <h3 className="bi-heading-4">Empresas públicas <span className="tabular-nums" style={textoSecundario}>{empresas.length}</span></h3>
            <span className="bi-caption" style={textoSecundario}>Indicação de ponto focal opcional. Ficam fora das contas do painel.</span>
          </header>
          <ul>{empresas.map((m) => <LinhaOrgao key={m.orgao.sigla} m={m} />)}</ul>
        </section>
      )}
      {filtrados.length === 0 && <p className="bi-body">Nenhum órgão corresponde aos filtros.</p>}
    </div>
  );
}
