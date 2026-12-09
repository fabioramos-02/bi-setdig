import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentTopBar } from "@/components/ds/ContentTopBar";
import { RelatorioCapa } from "@/components/dashboard/RelatorioCapa";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { getRede } from "@/lib/data";
import { MARCOS, marcosPorOrgao, ROTULO_LOGIN, ROTULO_PTD, situacaoSmartPass, type MarcoId, type MarcosOrgao } from "@/lib/rede";
import { Email, ESTADO, MarcoChip, Selo, textoSecundario } from "../comum";

export function generateStaticParams() {
  return getRede().orgaos.map((o) => ({ sigla: o.sigla.toLowerCase() }));
}

export async function generateMetadata({ params }: { params: Promise<{ sigla: string }> }): Promise<Metadata> {
  const { sigla } = await params;
  return { title: `Rede — ${sigla.toUpperCase()} | SETDIG` };
}

const link = { color: "var(--ds-color-primary-600)" };

/** Detalhe de cada marco na ficha, com link para o painel de origem quando houver. */
function detalhe(m: MarcosOrgao, id: MarcoId): React.ReactNode {
  switch (id) {
    case "encontros": return m.encontros.length ? `Foi ao ${m.encontros.join(" e ao ")}` : null;
    case "inventario": return <Link href="/inventario-sistemas" className="hover:underline" style={link}>ver inventário</Link>;
    case "censo": return m.censo ? <Link href={`/censo-digital/${m.orgao.sigla.toLowerCase()}`} className="hover:underline" style={link}>ver no censo</Link> : null;
    case "login": return ROTULO_LOGIN[m.login];
    case "ptd": return m.ptd && <>{ROTULO_PTD[m.ptd.situacao]}{m.ptd.link && <> · <a href={m.ptd.link} target="_blank" rel="noopener noreferrer" className="underline">documento</a></>}</>;
    default: return null;
  }
}

/** Ficha do órgão: tudo o que o BI sabe dele na Rede, para abrir antes de uma conversa. */
export default async function FichaOrgaoRede({ params }: { params: Promise<{ sigla: string }> }) {
  const { sigla } = await params;
  const d = getRede();
  const m = marcosPorOrgao(d).find((x) => x.orgao.sigla.toLowerCase() === sigla.toLowerCase());
  if (!m) notFound();
  const titulo = `Rede — ${m.orgao.rotulo}`;
  return (
    <div className="flex flex-col flex-1">
      <ContentTopBar title={titulo} />
      <main className="flex-1 p-4 sm:p-6 min-w-0 flex flex-col gap-2">
        <RelatorioCapa titulo={titulo} filtro={m.orgao.nome} />
        <Link href="/rede" className="bi-body-small hover:underline" style={link}>← Voltar para a Rede</Link>
        <p className="bi-heading-3 mb-2">{m.orgao.nome}</p>

        <div className="grid gap-4 md:grid-cols-2">
          <DashboardSection title="Pontos focais">
            {m.temPontoFocal ? (
              <div className="flex flex-col gap-4">
                {[m.titular, m.suplente].filter((p) => p !== null).map((p) => (
                  <div key={p.papel}>
                    <span className="bi-caption" style={textoSecundario}>{p.papel === "titular" ? "Titular" : "Suplente"}</span>
                    <p className="bi-body font-semibold">{p.nome}</p>
                    <Email p={p} />
                  </div>
                ))}
                <ul className="flex flex-col gap-1">
                  <li><Selo estado={m.publicadoDO ? "feito" : "falta"}>Nomeação {m.publicadoDO ? "publicada" : "não publicada"} no Diário Oficial</Selo></li>
                  <li><Selo estado={m.noGrupo ? "feito" : "falta"}>{m.noGrupo ? "No" : "Fora do"} grupo de WhatsApp da Rede</Selo></li>
                </ul>
              </div>
            ) : (
              <p className="bi-body">O órgão ainda não indicou ponto focal.</p>
            )}
          </DashboardSection>

          <DashboardSection title="Marcos na Rede">
            <ul className="flex flex-col gap-2">
              {MARCOS.filter((x) => x.id !== "encontros" || d.presencas.length > 0).map((x) => {
                const e = m.estados[x.id];
                const extra = detalhe(m, x.id);
                return (
                  <li key={x.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <MarcoChip rotulo={x.rotulo} estado={e} />
                    <span className="bi-body-small" style={{ color: e === "sem_info" ? "var(--ds-color-text-muted)" : ESTADO[e].cor }}>{ESTADO[e].rotulo}</span>
                    {extra && <span className="bi-body-small" style={textoSecundario}>· {extra}</span>}
                  </li>
                );
              })}
            </ul>
          </DashboardSection>
        </div>

        {(m.sistemasSmartPass.length > 0 || m.sistemasEds.length > 0) && (
          <DashboardSection title="Sistemas com login gov.br">
            <ul className="bi-body flex flex-col gap-1">
              {m.sistemasSmartPass.map((s) => <li key={s.sistema}><strong>{s.nome}</strong> · SmartPass · {situacaoSmartPass(s, d.smartpass?.rotulos ?? {})}</li>)}
              {m.sistemasEds.map((s) => <li key={s.sistema}><strong>{s.sistema}</strong> · Controlador</li>)}
            </ul>
          </DashboardSection>
        )}
      </main>
    </div>
  );
}
