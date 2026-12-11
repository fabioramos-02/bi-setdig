import { Sidebar } from "@/components/ds/Sidebar";
import { PeriodoProvider } from "@/lib/periodo-context";
import { orgaosComErroOuVazio } from "@/lib/server/bancos-live";
import { limitesPeriodo, sitesOuVazio } from "@/lib/server/matomo-live";

// Dados buscados ao vivo a cada visita (sites do menu, período até hoje).
export const dynamic = "force-dynamic";

export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  // min/max do filtro de período (Sidebar + conteúdo via PeriodoProvider):
  // de 01/01/2024 até hoje.
  const { min, max } = limitesPeriodo();
  // Sites do Matomo alimentam o select da Sidebar (/sites/[idsite]) — Sidebar
  // é Client e não pode chamar o Matomo.
  const [sites, orgaosComErro] = await Promise.all([sitesOuVazio(), orgaosComErroOuVazio()]);
  // Lista de órgãos pro filtro de /avaliacao-carta — mesmo motivo: Sidebar é Client.
  const orgaosQualidade = orgaosComErro
    .slice()
    .sort((a, b) => a.orgaoSigla.localeCompare(b.orgaoSigla));

  return (
    <PeriodoProvider min={min} max={max}>
      <div className="flex min-h-screen">
        <Sidebar sites={sites} orgaosQualidade={orgaosQualidade} />
        {/* min-w-0: sem isto, gráficos de largura fixa (mapa/Recharts) impedem o
            flex de encolher e estouram o viewport no mobile ("não enquadrado"). */}
        <div className="flex-1 flex flex-col md:pl-64 min-w-0">{children}</div>
      </div>
    </PeriodoProvider>
  );
}
