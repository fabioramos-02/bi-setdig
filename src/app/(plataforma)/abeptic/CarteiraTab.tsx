"use client";

import { useEffect, useMemo, useState } from "react";
import { Select } from "@/components/dashboard/Select";
import {
  FILTROS_VAZIOS,
  filtrarAcoes,
  numero,
  ORDEM_RESULTADO,
  passaFiltros,
  ROTULO_RESULTADO,
  textoPontuacao,
  type FiltrosPlano,
  type OperationalAction,
  type OperationalPlan,
} from "@/lib/plano-iospd";
import { usePedidoCarteira } from "./Navegacao";
import { caixa, Chip, Contato, COR_RESULTADO, nomeFocal, textoSecundario } from "./comum";

/** Aba 4: carteira de ações com filtros por resultado, ponto focal, frente e busca. */
export function CarteiraTab({ plano }: { plano: OperationalPlan }) {
  const [f, setF] = useState<FiltrosPlano>(FILTROS_VAZIOS);
  const pedido = usePedidoCarteira();
  // Card da aba Resultado pediu um filtro: começa a carteira por ele.
  useEffect(() => {
    if (pedido.vez > 0) setF({ ...FILTROS_VAZIOS, resultado: pedido.resultado }); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pedido]);
  const muda = (k: keyof FiltrosPlano) => (v: string) => setF((atual) => ({ ...atual, [k]: v }));
  const focal = useMemo(() => new Map(plano.focalPoints.map((p) => [p.id, p])), [plano.focalPoints]);
  const acoes = useMemo(() => filtrarAcoes(plano.actions, f), [plano.actions, f]);
  const conta = (k: keyof FiltrosPlano, valor: string, ler: (a: OperationalAction) => string) =>
    plano.actions.filter((a) => passaFiltros(a, f, k) && ler(a) === valor).length;
  const focaisComAcao = plano.focalPoints.filter((p) => plano.actions.some((a) => a.focalPointId === p.id));
  const ativo = f.resultado || f.focal || f.frente || f.busca.trim();

  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>Filtre pelo resultado de 2026, pelo ponto focal ou pela frente. Abra a ação para ver o que a evidência de 2027 cobra.</p>

      <div className="flex flex-wrap gap-3 items-end">
        <Select
          label="Resultado 2026"
          value={f.resultado}
          onChange={muda("resultado")}
          todosLabel="Todos"
          opcoes={ORDEM_RESULTADO.map((s) => ({ value: s, label: `${ROTULO_RESULTADO[s]} (${conta("resultado", s, (a) => a.result2026.status)})` }))}
        />
        <Select
          label="Ponto focal"
          value={f.focal}
          onChange={muda("focal")}
          todosLabel="Todos"
          maxWidth={260}
          opcoes={focaisComAcao.map((p) => ({ value: p.id, label: `${nomeFocal(p)} (${conta("focal", p.id, (a) => a.focalPointId ?? "sem_ponto_focal")})` }))}
        />
        <Select
          label="Frente"
          value={f.frente}
          onChange={muda("frente")}
          todosLabel="Todas"
          maxWidth={260}
          opcoes={plano.fronts.map((fr) => ({ value: fr.id, label: `${fr.name} (${conta("frente", fr.id, (a) => a.front)})` }))}
        />
        <label className="ds-field" style={{ maxWidth: 260 }}>
          <span className="ds-field__label">Buscar</span>
          <input className="ds-input" type="search" value={f.busca} onChange={(e) => muda("busca")(e.target.value)} placeholder="Ex.: CadÚnico, gov.br, nuvem" />
        </label>
        <button type="button" className="bi-body-small underline disabled:opacity-40 pb-2" onClick={() => setF(FILTROS_VAZIOS)} disabled={!ativo}>
          Limpar filtros
        </button>
      </div>

      <p className="bi-body" aria-live="polite"><strong>{acoes.length}</strong> de {plano.actions.length} ações</p>

      {acoes.length === 0 && <p className="bi-body" style={textoSecundario}>Nenhuma ação com esses filtros.</p>}

      <div className="flex flex-col gap-3">
        {acoes.map((a) => {
          const p = a.focalPointId ? focal.get(a.focalPointId) : undefined;
          const s = a.result2026.status;
          return (
            <details key={a.id} style={{ ...caixa, borderLeft: `4px solid ${COR_RESULTADO[s]}` }} className="break-inside-avoid">
              <summary className="cursor-pointer flex flex-col gap-1">
                <div className="flex flex-wrap gap-2">
                  <Chip>{a.indicator2027}</Chip>
                  <Chip cor={COR_RESULTADO[s]}>{ROTULO_RESULTADO[s]}{s !== "sem_item" && <> · {textoPontuacao(a.result2026)}</>}</Chip>
                  {a.origin === "regra_ajustada_2027" && <Chip>Regra mais exigente em 2027</Chip>}
                </div>
                <h3 className="bi-body font-semibold">{a.title}</h3>
                <p className="bi-body-small" style={textoSecundario}>{a.action}</p>
                <p className="bi-caption" style={textoSecundario}>
                  <strong>{a.owner}</strong>{p && <> · {nomeFocal(p)}</>} · Peso 2027: {numero(a.weight2027)}
                </p>
              </summary>
              <div className="grid gap-4 md:grid-cols-[2fr_1fr] mt-4 bi-body-small">
                <div className="flex flex-col gap-2">
                  <h4 className="font-semibold">O que a evidência cobra (2027)</h4>
                  <p>{a.evidence2027.question}</p>
                  {a.evidence2027.qualifiers.length > 0 ? (
                    <ul className="list-disc pl-5">{a.evidence2027.qualifiers.map((q) => <li key={q}>{q}</li>)}</ul>
                  ) : (
                    <p style={textoSecundario}>Sem qualificadores na proposta: a resposta é sobre a pergunta inteira.</p>
                  )}
                  <h4 className="font-semibold">Entrega esperada</h4>
                  <p>{a.deliverable}</p>
                  <h4 className="font-semibold">Dependências</h4>
                  <p>{a.dependencies.join(" · ") || "Nenhuma"}</p>
                </div>
                <aside className="flex flex-col gap-1">
                  <h4 className="font-semibold">Ponto focal</h4>
                  {p ? <><strong>{p.name}</strong><span style={textoSecundario}>{p.unit} · {p.role}</span><Contato f={p} /></> : <span>Não informado</span>}
                  <h4 className="font-semibold mt-2">Resultado 2026</h4>
                  <span>{a.previous2026 ? `Indicador ${a.previous2026}: ${textoPontuacao(a.result2026)}` : "Não existia em 2026"}</span>
                  <h4 className="font-semibold mt-2">Fonte</h4>
                  <span style={textoSecundario}>{a.source}</span>
                </aside>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
