import { NextResponse } from "next/server";
import { getTfsContrato, getTfsEtpUst, getTfsFinanceiro } from "@/lib/data";
import { backlogTfs } from "@/lib/server/tfs-live";
import { prepararResumoXvia } from "@/lib/xvia-resumo";
import { respostasSecretario } from "@/lib/xvia-secretario";

// Calculado ao vivo a partir do TFS. O painel.py do lancar-demandas-xvia lê este arquivo e
// grava as mesmas 5 respostas no dashboard "Visão do Secretário" do TFS: uma conta só, no BI.
export const dynamic = "force-dynamic";

export async function GET() {
  const tfs = await backlogTfs();
  if (!tfs) return NextResponse.json({ erro: "sem dados do TFS" }, { status: 503 });
  const hoje = tfs.consultadoEm.slice(0, 10);
  const r = prepararResumoXvia({
    itens: tfs.itens, sprints: tfs.sprints, contrato: getTfsContrato(), etp: getTfsEtpUst(),
    financeiro: getTfsFinanceiro(), hoje, recorte: false,
  });
  return NextResponse.json({
    atualizadoEm: hoje,
    cabecalho: r.cabecalho,
    painel: "https://bi-setdig.vercel.app/projeto-xvia?visao=secretario&aba=relatorio",
    respostas: respostasSecretario(r).map(({ destino, ...x }) => ({ ...x, link: `https://bi-setdig.vercel.app/projeto-xvia?visao=${destino.nivel}&aba=${destino.aba}` })),
  });
}
