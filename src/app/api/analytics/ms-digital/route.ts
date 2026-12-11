import { NextRequest, NextResponse } from "next/server";
import { relatorioMsDigital } from "@/lib/server/ga4-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Relatório do MS Digital para um período qualquer (data passada ou intervalo
 * escolhido no filtro). O período corrente já vem pronto na própria página. */
export async function GET(req: NextRequest) {
  const inicio = req.nextUrl.searchParams.get("inicio");
  const fim = req.nextUrl.searchParams.get("fim");
  if (!inicio || !fim) {
    return NextResponse.json({ error: "parâmetros 'inicio' e 'fim' (YYYY-MM-DD) são obrigatórios" }, { status: 400 });
  }

  try {
    return NextResponse.json(await relatorioMsDigital(inicio, fim));
  } catch (exc) {
    console.error("[api/analytics/ms-digital] falhou:", exc);
    return NextResponse.json({ error: "GA4 indisponível" }, { status: 502 });
  }
}
