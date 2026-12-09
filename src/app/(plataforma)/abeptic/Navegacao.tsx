"use client";

import { createContext, useContext, useState } from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { Tabs, type TabItem } from "@/components/dashboard/Tabs";

type Ir = (aba: string, resultado?: string) => void;
const Contexto = createContext<{ ir: Ir; pedido: { resultado: string; vez: number } }>({
  ir: () => {},
  pedido: { resultado: "", vez: 0 },
});

/** Abas da ABEPTIC com navegação pelos cards: um card leva à aba (e, na carteira, já aplica o filtro). */
export function AbasAbeptic({ items }: { items: TabItem[] }) {
  const [ativa, setAtiva] = useState(items[0].id);
  const [pedido, setPedido] = useState({ resultado: "", vez: 0 });
  const ir: Ir = (aba, resultado) => {
    if (resultado !== undefined) setPedido((p) => ({ resultado, vez: p.vez + 1 }));
    setAtiva(aba);
    requestAnimationFrame(() => {
      const tab = document.getElementById(`tab-${aba}`);
      tab?.scrollIntoView({ behavior: "smooth", block: "start" });
      tab?.focus({ preventScroll: true });
    });
  };
  return (
    <Contexto.Provider value={{ ir, pedido }}>
      <Tabs items={items} ativa={ativa} onAtivaChange={setAtiva} />
    </Contexto.Provider>
  );
}

/** Filtro de resultado pedido por um card (a carteira aplica quando `vez` muda). */
export function usePedidoCarteira() {
  return useContext(Contexto).pedido;
}

/** MetricCard clicável: botão inteiro, com a dica do destino no rodapé. */
export function CardLink({
  aba,
  resultado,
  destino,
  ...card
}: React.ComponentProps<typeof MetricCard> & { aba: string; resultado?: string; destino: string }) {
  const { ir } = useContext(Contexto);
  return (
    <button
      type="button"
      onClick={() => ir(aba, resultado)}
      className="card-link text-left h-full rounded-[var(--ds-radius-md)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      aria-label={`${card.label}: ${card.value}. ${destino}`}
    >
      <MetricCard {...card}>
        <span className="bi-body-small mt-3 inline-flex items-center gap-1 font-semibold" style={{ color: "var(--ds-color-primary-600)" }}>
          {destino}
          <span aria-hidden className="material-icons card-link__seta" style={{ fontSize: 16 }}>arrow_forward</span>
        </span>
      </MetricCard>
    </button>
  );
}
