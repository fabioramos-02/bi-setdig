# datasets/

Dados **publicados** que o portal lê em build-time. Nenhuma chamada de API em runtime (ADR-001) — o portal só lê estes JSONs.

Gerados pelo pipeline em [`../data-platform/`](../data-platform/). **Não edite à mão.**

## Estrutura

```
datasets/
├── catalog.json          # índice de todos os datasets (fonte, versão, linhas, bytes, updatedAt)
├── <fonte>/<versão>/<dataset>.json
└── logs/                 # 1 registro por execução do pipeline (ok/rows/bytes)
```

- **fonte**: uma pasta por origem do dado; lista e contexto em [`../docs/fontes-de-dados.md`](../docs/fontes-de-dados.md).
- **versão**: `vN`. Mudança de shape que quebra = nova pasta (ADR-004). Ex.: GA4 virou `v2` ao ganhar recorte por período.
- **schema**: cada dataset tem um contrato em [`../data-platform/schemas/`](../data-platform/schemas/) — fonte da verdade dos tipos TS em `src/lib/data.ts`.

## Datasets

De onde vem cada fonte, quem mantém, como atualiza, que telas usam e as limitações: [`../docs/fontes-de-dados.md`](../docs/fontes-de-dados.md).
Dados por período (`{ dia, semana, mes, ano }`) seguem o ADR-007.

## Atualização

Atualizados **automaticamente** todo dia pelo cron [`.github/workflows/refresh-datasets.yml`](../.github/workflows/refresh-datasets.yml) (roda o pipeline + commita) — antes disso os JSONs ficavam presos no último `python run.py` manual. Pra rodar sob demanda: aba Actions → "Refresh datasets" → Run workflow, ou local:

```bash
python data-platform/run.py
```
