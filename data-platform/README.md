# data-platform/

Scripts que transformam **planilhas e listas mantidas à mão** em JSON de [`../datasets/`](../datasets/).
Matomo, GA4, TFS e os bancos **não passam mais por aqui**: o servidor do BI consulta essas fontes ao vivo
(`src/lib/server/*-live.ts`, ADR-019). Nada aqui roda sozinho nem faz commit: quem muda a planilha roda o
script e commita o JSON.

## O que tem

- **`build_*.py`** — um por planilha: `build_catalogo.py` (serviços do app), `build_censo.py`, `build_etapas_n4.py`
  (lê as etapas das cartas no banco, na rede da SETDIG), `build_inventario_sistemas.py`, `build_rede.py`.
- **`enriquecer_catalogo_com_url.py`** — re-casa os links do catálogo do app sem reler o xlsx.
- **`extract/cartas.py`** — só as etapas das cartas, para o `build_etapas_n4.py`.
- **`extract/tfs.py`** + **`scripts/criar_queries_tfs.py`** — criam ou atualizam as consultas salvas em
  `Shared Queries/BI SETDIG` no TFS, que o BI lê ao vivo.
- **`scripts/stakeholders_do_vault.py`** — órgãos e pontos focais do X-VIA a partir do vault.
- **`transform/`** — regras puras das planilhas (censo, inventário de sistemas, rede), com testes `*_test.py`.
- **`validate/rules.py`** — campo obrigatório e não-negativo. Falha aborta o publish (dado velho > dado errado).
- **`publish/writer.py`** — escreve `datasets/<fonte>/<versão>/<dataset>.json` e atualiza `catalog.json`.
- **`schemas/`** — contrato JSON de cada dataset publicado.
- **`reference/`** — dados de apoio: `ibge_ms.json` (código → nome do município, também lido pelo BI) e os links
  do catálogo do app.

## Rodar

```bash
pip install -r requirements.txt

python data-platform/build_catalogo.py            # catálogo de serviços do app (lê o xlsx manual + enriquece com URL)
python data-platform/enriquecer_catalogo_com_url.py  # só re-casa URL no catálogo já publicado (sem reler o xlsx)
python data-platform/scripts/criar_queries_tfs.py # cria/atualiza Shared Queries/BI SETDIG no TFS (TFS_PAT no .env)
python data-platform/scripts/stakeholders_do_vault.py <vault>/10-conhecimento/secretarias  # órgãos (preserva o preenchido à mão)
```

Testes: `cd data-platform/transform && python censo_test.py` (idem `rede_test.py`, `inventario_sistemas_test.py`).

O catálogo do app ganha `url` por serviço via `reference/ms_digital_catalogo_urls.py` (cópia curada do repo irmão
bench-carta) — casa por nome-folha/rótulo GA4, ~83% de cobertura; sem match fica `null` ("link não cadastrado" na UI).

## Convenções

- **ADR-004**: mudança de shape que quebra = nova pasta de versão (`v2`).
- **≤2MB por dataset**: agregar no transform, não despejar bruto.
