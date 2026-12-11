import { NextRequest, NextResponse } from "next/server";
import { relatorioPortalMs } from "@/lib/server/matomo-live";
import { relacaoCartasOuVazia } from "@/lib/server/bancos-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Relatório do Portal Único para um período qualquer (data passada ou intervalo
 * escolhido no filtro). O período corrente já vem pronto na própria página. */
export async function GET(req: NextRequest) {
  const inicio = req.nextUrl.searchParams.get("inicio");
  const fim = req.nextUrl.searchParams.get("fim");
  if (!inicio || !fim) {
    return NextResponse.json({ error: "parâmetros 'inicio' e 'fim' (YYYY-MM-DD) são obrigatórios" }, { status: 400 });
  }

  try {
    return NextResponse.json(await relatorioPortalMs(inicio, fim, await relacaoCartasOuVazia()));
  } catch (exc) {
    console.error("[api/analytics/portal-ms] falhou:", exc);
    return NextResponse.json({ error: "Matomo indisponível" }, { status: 502 });
  }
}
