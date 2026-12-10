"use client";

/** Busca + filtros de um catálogo do Ecossistema Digital. Cada filtro é um
 *  select com "valor vazio = todos". `aoLimpar` volta ao estado inicial. */
export type FiltroSelect = {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: { valor: string; rotulo: string }[];
  rotuloTodos: string;
  aoMudar: (valor: string) => void;
};

export function FiltrosCatalogo({
  idBusca,
  rotuloBusca,
  busca,
  aoBuscar,
  filtros,
  podeLimpar,
  aoLimpar,
}: {
  idBusca: string;
  rotuloBusca: string;
  busca: string;
  aoBuscar: (v: string) => void;
  filtros: FiltroSelect[];
  podeLimpar: boolean;
  aoLimpar: () => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end gap-3 print:hidden">
      {filtros.map((f) => (
        <label key={f.id} htmlFor={f.id} className="flex flex-col gap-1 bi-label" style={{ color: "var(--ds-color-text-primary)" }}>
          {f.rotulo}
          <select id={f.id} className="ds-select" value={f.valor} onChange={(e) => f.aoMudar(e.target.value)}>
            <option value="">{f.rotuloTodos}</option>
            {f.opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label htmlFor={idBusca} className="flex flex-col gap-1 bi-label flex-1 min-w-0" style={{ color: "var(--ds-color-text-primary)", minWidth: 200 }}>
        {rotuloBusca}
        <input id={idBusca} type="search" className="ds-input w-full" value={busca} onChange={(e) => aoBuscar(e.target.value)} />
      </label>
      {podeLimpar && (
        <button type="button" className="ds-button ds-button--ghost" onClick={aoLimpar}>
          Limpar filtros
        </button>
      )}
    </div>
  );
}

