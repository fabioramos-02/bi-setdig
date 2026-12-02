import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { PERIODO_ACESSOS_CENSO, type LinhaAcessosCenso } from "@/lib/acessos-censo";
import type { CartaVisita } from "@/lib/acessos-cartas";
import { CartasMaisAcessadas } from "./CartasMaisAcessadas";

const n = (v: number) => v.toLocaleString("pt-BR");

/** Acessos × serviços declarados no Censo, em período fechado. */
export function AcessosCensoSecao({ linhas, porCarta }: { linhas: LinhaAcessosCenso[]; porCarta: CartaVisita[] }) {
  if (porCarta.length === 0) return null;
  const total = linhas.reduce((a, l) => a + l.acessos, 0);
  const declarados = linhas.reduce((a, l) => a + (l.declarados ?? 0), 0);
  const fora = linhas.filter((l) => l.declarados === null);
  const foraAcessos = fora.reduce((a, l) => a + l.acessos, 0);
  return (
    <>
      <DashboardSection title={`Quem recebe mais acessos declarou mais serviços? (${PERIODO_ACESSOS_CENSO})`}>
        <p className="bi-body mb-3" style={{ color: "var(--ds-color-text-secondary)" }}>
          Foram {n(total)} acessos às cartas e {n(declarados)} serviços declarados no Censo Digital. {fora.length} órgãos não
          declararam serviços e somam {n(foraAcessos)} acessos ({((foraAcessos / total) * 100).toFixed(0)}%).
        </p>
        <div className="overflow-x-auto max-h-[480px] print:max-h-none">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ color: "var(--ds-color-text-muted)" }}>
                <th scope="col" className="text-left py-1.5 px-2">Órgão</th>
                <th scope="col" className="text-right py-1.5 px-2">Acessos</th>
                <th scope="col" className="text-right py-1.5 px-2">Serviços declarados</th>
                <th scope="col" className="text-right py-1.5 px-2">Cartas ativas</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.orgaoSigla} style={{ borderTop: "1px solid var(--ds-color-border)" }}>
                  <th scope="row" className="text-left font-medium py-1.5 px-2">{l.orgaoSigla}</th>
                  <td className="text-right py-1.5 px-2">{n(l.acessos)}</td>
                  <td className="text-right py-1.5 px-2">{l.declarados === null ? "Não declarou" : n(l.declarados)}</td>
                  <td className="text-right py-1.5 px-2">{n(l.cartasAtivas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 bi-body-small" style={{ color: "var(--ds-color-text-muted)" }}>
          Período fixo, anterior à falha na contagem de visitas. Os serviços declarados são os que o próprio órgão informou
          no Censo, sem conferência externa. As cartas ativas são as de hoje. Um serviço declarado pode não ter carta
          correspondente no Portal.
        </p>
      </DashboardSection>
      <DashboardSection title={`As 10 cartas mais acessadas (${PERIODO_ACESSOS_CENSO})`}>
        <CartasMaisAcessadas porCarta={porCarta} rotuloPeriodo={PERIODO_ACESSOS_CENSO} />
      </DashboardSection>
    </>
  );
}
