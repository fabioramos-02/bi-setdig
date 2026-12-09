import { StoryCard } from "@/components/dashboard/StoryCard";
import { faltaParaSelo, numero, ROTULO_SELO, type RankingUfs, type SeloUf } from "@/lib/plano-iospd";
import { textoSecundario } from "./comum";

/** Cor do selo só como reforço: o nome do selo vem sempre escrito ao lado. */
const COR_SELO: Record<SeloUf, string> = {
  ouro: "#B7892B",
  prata: "#8C939D",
  bronze: "#A8653A",
  "sem-selo": "var(--ds-color-border)",
};

/** Aba 2: as 26 UFs no IOSPD 2026, de 1º a 26º, com MS em destaque e a média nacional marcada. */
export function RankingTab({ ranking }: { ranking: RankingUfs }) {
  const ms = ranking.ufs.find((u) => u.uf === "MS");
  const falta = faltaParaSelo(ranking);
  const acima = ms ? ranking.ufs.filter((u) => u.total > ranking.mediaNacional).length : 0;
  return (
    <div className="flex flex-col gap-6">
      {ms && (
        <StoryCard
          anchor={<>MS ficou em <strong>{ms.posicao}º entre {ranking.ufs.length} UFs</strong>, com {numero(ms.total)} pontos e Selo {ROTULO_SELO[ms.selo]}. {falta && <>Faltaram <strong>{numero(falta.pontos)} pontos</strong> para o Selo {ROTULO_SELO[falta.selo]} (a menor nota com {ROTULO_SELO[falta.selo]} foi a de {falta.referencia.nome}, {numero(falta.referencia.total)}).</>}</>}
          caption={`Em 2025, MS teve Selo ${ROTULO_SELO[ranking.ms2025.selo]} com ${numero(ranking.ms2025.pontos)} pontos. Média nacional em 2026: ${numero(ranking.mediaNacional)}; ${acima} UFs ficaram acima dela. O Paraná não participou.`}
          comoLerRecolhido
          comoLer="Cada barra é a nota final da UF no índice, de 0 a 100. A linha tracejada marca a média nacional. O selo é o que a ABEP atribuiu a cada UF; sem selo significa abaixo de 70 pontos."
        />
      )}
      <ol className="flex flex-col gap-1" aria-label="Ranking das UFs no IOSPD 2026">
        {ranking.ufs.map((u) => {
          const eMs = u.uf === "MS";
          return (
            <li
              key={u.uf}
              className="grid items-center gap-2 sm:gap-3 py-1 px-2 rounded grid-cols-[2rem_2.25rem_1fr_4.75rem] sm:grid-cols-[2.5rem_11rem_1fr_4.5rem]"
              style={{
                background: eMs ? "var(--ds-color-background-muted)" : undefined,
                outline: eMs ? "2px solid var(--ds-color-primary-600)" : undefined,
              }}
              aria-current={eMs ? "true" : undefined}
            >
              <span className="bi-body-small text-right tabular-nums" style={textoSecundario}>{u.posicao}º</span>
              <span className={`bi-body-small truncate ${eMs ? "font-bold" : ""}`} title={u.nome}>
                <span className="sm:hidden">{u.uf}</span>
                <span className="hidden sm:inline">{u.nome}</span>
              </span>
              <span className="relative h-5" aria-hidden>
                <span
                  className="absolute inset-y-0 left-0 rounded-sm"
                  style={{ width: `${u.total}%`, background: eMs ? "var(--ds-color-primary-600)" : COR_SELO[u.selo] }}
                />
                <span
                  className="absolute -inset-y-1 border-l-2 border-dashed"
                  style={{ left: `${ranking.mediaNacional}%`, borderColor: "var(--ds-color-text-secondary)" }}
                />
              </span>
              <span className="bi-body-small text-right tabular-nums">
                <strong>{numero(u.total)}</strong>
                <span className="block bi-caption" style={textoSecundario}>{ROTULO_SELO[u.selo]}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="bi-caption" style={textoSecundario}>
        Fonte: resultado oficial do Índice ABEP 2026, publicado pela ABEP-TIC. Linha tracejada: média nacional ({numero(ranking.mediaNacional)}).
      </p>
    </div>
  );
}
