"use client";

import { useRef } from "react";
import { FileSignature, FileText, Puzzle } from "lucide-react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { dataCurta } from "@/lib/ecossistema";
import type { PortalUnicoAplicacaoRelacao, AmbienteAplicacao, SistemaComAssinador, FormularioFormFlow } from "@/lib/data";
import { SistemasGovBrSection } from "./ecossistema/SistemasGovBrSection";
import { AssinadorSection } from "./ecossistema/AssinadorSection";
import { FormFlowSection } from "./ecossistema/FormFlowSection";

/** Data (ISO) da última atualização de cada catálogo; `null` quando não publicado. */
export type AtualizacoesEcossistema = {
  sistemas: string | null;
  assinador: string | null;
  formularios: string | null;
};

/** Aba do ecossistema digital do Portal Único: 3 números no topo respondem
 *  "qual o tamanho do ecossistema?"; os catálogos ficam fechados logo abaixo e
 *  só abrem quando a pessoa quer o detalhe (clique no card ou no título). */
export function EcossistemaTab({
  sistemas,
  contagemAmbientes,
  sistemasAssinador,
  formularios,
  siglasOrgaos,
  cartasDigitais,
  atualizacoes,
}: {
  sistemas: PortalUnicoAplicacaoRelacao[];
  contagemAmbientes: Record<AmbienteAplicacao, number>;
  sistemasAssinador: SistemaComAssinador[];
  formularios: FormularioFormFlow[];
  siglasOrgaos: Set<string>;
  cartasDigitais: number;
  atualizacoes: AtualizacoesEcossistema;
}) {
  const refLogin = useRef<HTMLDetailsElement>(null);
  const refAssinatura = useRef<HTMLDetailsElement>(null);
  const refFormularios = useRef<HTMLDetailsElement>(null);

  const abrir = (alvo: "login" | "assinatura" | "formularios") => {
    const el = { login: refLogin, assinatura: refAssinatura, formularios: refFormularios }[alvo].current;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector("summary")?.focus({ preventScroll: true });
  };

  const cards = [
    sistemas.length > 0 && {
      alvo: "login" as const,
      icon: Puzzle,
      label: "Sistemas que usam o login Gov.BR",
      value: sistemas.length,
      sub: `${contagemAmbientes.prod} em produção, ${contagemAmbientes.hom} em homologação, ${contagemAmbientes.dev} em teste`,
    },
    sistemasAssinador.length > 0 && {
      alvo: "assinatura" as const,
      icon: FileSignature,
      label: "Sistemas que usam a assinatura Gov.BR",
      value: sistemasAssinador.length,
      sub: sistemas.length > 0 ? `de ${sistemas.length} sistemas com login Gov.BR` : "assinam documentos pelo Portal Único",
    },
    formularios.length > 0 && {
      alvo: "formularios" as const,
      icon: FileText,
      label: "Serviços com formulário digital",
      value: formularios.length,
      sub: cartasDigitais > 0 ? `de ${cartasDigitais} serviços digitais cadastrados nas cartas` : "serviços com formulário publicado",
    },
  ].filter((c): c is Exclude<typeof c, false> => Boolean(c));

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="titulo-ecossistema">
        <h2 id="titulo-ecossistema" className="bi-heading-1 bi-narrative mb-1" style={{ color: "var(--ds-color-text-primary)" }}>
          Qual o tamanho do ecossistema digital do Portal Único?
        </h2>
        <p className="bi-body mb-4" style={{ color: "var(--ds-color-text-secondary)" }}>
          Sistemas que usam o login e a assinatura Gov.BR e serviços com formulário digital. Clique num número para ver a lista.
        </p>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
          {cards.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => abrir(c.alvo)}
              className="card-link text-left h-full rounded-[var(--ds-radius-md)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label={`${c.label}: ${c.value}. Ver a lista`}
            >
              <MetricCard icon={c.icon} label={c.label} value={c.value} sub={c.sub}>
                <span className="bi-label" style={{ color: "var(--ds-color-primary-600)" }}>
                  Ver a lista
                </span>
              </MetricCard>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-3">
        {sistemas.length > 0 && (
          <SistemasGovBrSection
            ref={refLogin}
            sistemas={sistemas}
            contagem={contagemAmbientes}
            siglas={siglasOrgaos}
            atualizadoEm={dataCurta(atualizacoes.sistemas)}
          />
        )}
        {sistemasAssinador.length > 0 && (
          <AssinadorSection
            ref={refAssinatura}
            sistemas={sistemasAssinador}
            totalLogin={sistemas.length}
            siglas={siglasOrgaos}
            atualizadoEm={dataCurta(atualizacoes.assinador)}
          />
        )}
        {formularios.length > 0 && (
          <FormFlowSection
            ref={refFormularios}
            formularios={formularios}
            cartasDigitais={cartasDigitais}
            atualizadoEm={dataCurta(atualizacoes.formularios)}
          />
        )}
      </div>
    </div>
  );
}
