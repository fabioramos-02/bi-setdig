"use client";

import { Suspense, useState } from "react";
import { SidebarLogo } from "@/components/ds/SidebarLogo";
import { SidebarNavItem } from "@/components/ds/SidebarNavItem";
import { SidebarSiteSelect } from "@/components/dashboard/SidebarSiteSelect";
import { SidebarPeriodFilter } from "@/components/dashboard/SidebarPeriodFilter";
import { SidebarOrgaoFilter } from "@/components/dashboard/SidebarOrgaoFilter";
import { ThemeToggle } from "@/components/ds/ThemeToggle";
import type { Site, ErroOrgao } from "@/lib/data";

// Painéis agrupados pelo que respondem: uso dos canais, qualidade dos
// serviços e acompanhamento da gestão. Ícones: Material Icons (mesmo
// conjunto do www.ms.gov.br, já usado no resto do BI).
const GRUPOS = [
  {
    titulo: "Acessos",
    itens: [
      { nome: "Portal Único EDS", rota: "/analytics/portal-ms", icone: "language" },
      { nome: "MS Digital", rota: "/analytics/ms-digital", icone: "smartphone" },
      { nome: "Sites", rota: "/sites", icone: "public" },
    ],
  },
  {
    titulo: "Serviços",
    itens: [
      { nome: "Carta de Serviços", rota: "/servicos", icone: "menu_book" },
      { nome: "Avaliação da Carta", rota: "/avaliacao-carta", icone: "fact_check" },
      { nome: "Censo", rota: "/censo-digital", icone: "insights" },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { nome: "Relatório X-VIA", rota: "/projeto-xvia", icone: "assignment" },
      { nome: "Inventário de Sistemas", rota: "/inventario-sistemas", icone: "dns" },
      { nome: "ABEPTIC", rota: "/abeptic", icone: "emoji_events" },
      { nome: "Rede", rota: "/rede", icone: "hub" },
    ],
  },
];

/**
 * Navegação global — shell de todas as rotas (ver app/(plataforma)/layout.tsx).
 * Drawer com botão de menu em mobile (não bottom bar — os rótulos não
 * cabem sem cortar, drawer preserva legibilidade). Estilo em globals.css (`.sidebar-*`).
 */
export function Sidebar({ sites, orgaosQualidade }: { sites: Site[]; orgaosQualidade: ErroOrgao[] }) {
  const [aberta, setAberta] = useState(false);
  const fechar = () => setAberta(false);

  return (
    <>
      {/* Só quando fechado — aberto, o drawer tem o próprio botão de fechar. */}
      {!aberta && (
        <button
          type="button"
          onClick={() => setAberta(true)}
          aria-label="Abrir menu de navegação"
          style={{ background: "var(--ds-color-brand-skyline)", color: "var(--ds-color-white)", borderRadius: "var(--ds-radius-sm)" }}
          className="md:hidden fixed top-3 left-3 z-40 w-11 h-11 flex items-center justify-center print:hidden"
        >
          <span aria-hidden className="material-icons">menu</span>
        </button>
      )}

      {aberta && (
        <div className="fixed inset-0 bg-black/40 z-30 md:hidden print:hidden" onClick={fechar} aria-hidden="true" />
      )}

      <aside
        className={`sidebar fixed inset-y-0 left-0 w-64 z-40 flex flex-col transition-transform md:translate-x-0 print:hidden ${aberta ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="relative">
          <SidebarLogo />
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar menu de navegação"
            className="sidebar-fechar"
          >
            <span aria-hidden className="material-icons">close</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <nav className="sidebar-nav" aria-label="Painéis">
            {GRUPOS.map((g) => (
              <div key={g.titulo} className="sidebar-grupo" role="group" aria-labelledby={`grupo-${g.titulo}`}>
                <p id={`grupo-${g.titulo}`} className="sidebar-grupo__titulo">{g.titulo}</p>
                {g.itens.map((d) => (
                  <SidebarNavItem key={d.rota} {...d} onClick={fechar} />
                ))}
              </div>
            ))}
          </nav>
          <SidebarSiteSelect sites={sites} />
          <SidebarPeriodFilter />
          <Suspense fallback={null}>
            <SidebarOrgaoFilter orgaos={orgaosQualidade} />
          </Suspense>
        </div>
        <div className="sidebar-rodape">
          <ThemeToggle variante="menu" />
        </div>
      </aside>
    </>
  );
}
