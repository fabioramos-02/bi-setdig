import type { MetadataRoute } from "next";
import { getCensoTodos } from "@/lib/data";
import { sitesOuVazio } from "@/lib/server/matomo-live";

export const dynamic = "force-dynamic";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://bi-setdig.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const home = {
    url: `${baseUrl}/`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 1.0,
  };

  const analytics = ["/analytics/portal-ms", "/analytics/ms-digital"].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.9,
  }));

  const dominios = ["/avaliacao-carta", "/censo-digital", "/inventario-sistemas", "/servicos", "/sites"].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const censoOrgaos = getCensoTodos().map((o) => ({
    url: `${baseUrl}/censo-digital/${o.orgaoSigla.toLowerCase()}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const sites = (await sitesOuVazio()).map((s) => ({
    url: `${baseUrl}/sites/${s.idsite}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [home, ...analytics, ...dominios, ...censoOrgaos, ...sites];
}
