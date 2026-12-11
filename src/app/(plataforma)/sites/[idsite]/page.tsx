import { notFound } from "next/navigation";
import { sitesOuVazio } from "@/lib/server/matomo-live";
import { SiteDetailClient } from "./SiteDetailClient";

export default async function SiteDetalhePage({ params }: { params: Promise<{ idsite: string }> }) {
  const { idsite } = await params;
  const site = (await sitesOuVazio()).find((s) => String(s.idsite) === idsite);
  if (!site) notFound();

  return <SiteDetailClient site={site} />;
}
