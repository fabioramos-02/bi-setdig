# datasets/

Planilhas e listas mantidas à mão, em JSON, que o BI lê junto com as consultas ao vivo (ADR-019). Matomo, GA4, TFS
e os bancos **não** ficam aqui: o servidor consulta essas fontes a cada visita.

Gerados pelos scripts `build_*.py` de [`../data-platform/`](../data-platform/), ou editados à mão quando o documento
de fontes diz isso.

## Estrutura

```
datasets/
├── catalog.json          # índice de todos os datasets (fonte, versão, linhas, bytes, updatedAt)
└── <fonte>/<versão>/<dataset>.json
```

- **fonte**: uma pasta por origem do dado; lista e contexto em [`../docs/fontes-de-dados.md`](../docs/fontes-de-dados.md).
- **versão**: `vN`. Mudança de shape que quebra = nova pasta (ADR-004). Ex.: GA4 virou `v2` ao ganhar recorte por período.
- **schema**: cada dataset tem um contrato em [`../data-platform/schemas/`](../data-platform/schemas/) — fonte da verdade dos tipos TS em `src/lib/data.ts`.

## Datasets

De onde vem cada fonte, quem mantém, como atualiza, que telas usam e as limitações: [`../docs/fontes-de-dados.md`](../docs/fontes-de-dados.md).
`cartas/`, `tfs/v1/{itens,sprints,painel-time}` e `matomo/` são retrato fixo das fontes, gerado à mão por
`data-platform/run.py` (nada roda sozinho). O resto vem de planilhas e listas mantidas à mão.

## Atualização

Quem muda a planilha ou a lista roda o script correspondente e commita o JSON. Nada é atualizado nem commitado sozinho.
