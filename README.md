# Portal de BI — SETDIG

Plataforma de analytics do Governo de Mato Grosso do Sul (Next.js + Design System MS). Reúne, em domínios de negócio, os dados de uso dos canais digitais do Estado.

## Domínios

| Rota | O que mostra | Fonte |
|------|--------------|-------|
| `/analytics/portal-ms` | Portal web www.ms.gov.br | Matomo |
| `/analytics/ms-digital` | App MS Digital | GA4 |
| `/avaliacao-carta` | Avaliação da carta de serviço (erros reportados + satisfação) | Cartas |
| `/censo-digital` | Maturidade digital dos serviços por órgão (régua 0–4) — ver [docs/censo-maturidade.md](docs/censo-maturidade.md) | Censo (estático) |
| `/servicos` | Serviços do portal: acesso, avaliação e migração | Matomo + Cartas |
| `/sites/[idsite]` | Sites dos órgãos no Matomo | Matomo |
| `/inventario-sistemas` | Inventário de sistemas do Estado: responsáveis, uso entre órgãos, criticidade e qualidade do inventário — ver [docs/inventario-sistemas.md](docs/inventario-sistemas.md) | Planilha unificada (manual) |
| `/projeto-xvia` | Acompanhamento do Contrato 004/2026 (X-VIA): relatório do Secretário, visão do Gerente e detalhamento — ver [docs/projeto-xvia/](docs/projeto-xvia/) | TFS + contrato (manual) |

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind · Recharts.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build       # build de produção
npm run lint        # eslint
npm test            # node --test nativo (src/**/*.test.ts)
```

O servidor do BI consulta Matomo, GA4 e os bancos do MS Digital e do Portal Único **ao vivo**, a cada visita, com 15 minutos de cache só em memória (ADR-019). Carta de Serviços, Avaliação da carta e Relatório X-VIA leem um retrato fixo em `datasets/`, gerado à mão por `data-platform/run.py`. Nada é gravado em disco nem commitado automaticamente. Essas fontes só respondem na rede do Governo: copie `.env.example` para `.env` e rode na rede da SETDIG. Planilhas e listas mantidas à mão ficam em [`datasets/`](datasets/). De onde vem cada número: [`docs/fontes-de-dados.md`](docs/fontes-de-dados.md).

## Arquitetura

```
Matomo / GA4 / bancos MS Digital e Portal Único ── src/lib/server/*-live.ts (ao vivo, cache 15 min) ─┐
cartas, avaliação, TFS ── data-platform/run.py (à mão) ──┐                                            │
planilhas ── data-platform/build_*.py ───────────────────┴─ datasets/ (JSON) ── src/lib/data.ts ──────┴─ páginas
```

- **`src/lib/server/`** — consultas ao vivo e as regras de cada fonte.
- **`data-platform/`** — scripts que transformam planilhas em JSON. Ver [data-platform/README.md](data-platform/README.md).
- **`datasets/`** — JSON de planilhas e listas mantidas à mão + `catalog.json`. Ver [datasets/README.md](datasets/README.md).
- **`src/lib/`** — leitura de datasets, tipos, cálculo de insights (sem cálculo em componente).
- **`src/components/`** — DS (`ds/`), dashboard (`dashboard/`), gráficos (`charts/`).
- **`src/styles/ds-sis/`** — Design System MS vendorizado (ADR-006).

Decisões de projeto em `docs/architecture/` (ADRs) e convenções em [AGENTS.md](AGENTS.md).


## Padrões

- Sem fetch/cálculo em componente `.tsx` → mora em `src/lib/`.
- Tipografia/cor via tokens `var(--ds-*)`.
- Filtro de período (sidebar) nas rotas com dado; breakdowns em 4 períodos fixos (ADR-007).
