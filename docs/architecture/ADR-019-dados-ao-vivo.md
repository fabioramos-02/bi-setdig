# ADR-019 — Dados ao vivo das fontes, sem commit de dados

Data: 11/12/2026. Situação: adotado. Substitui o ADR-001 e limita o ADR-004 e o ADR-010.

## Contexto

O pipeline Python extraía Matomo, GA4, TFS e os bancos, gravava JSON em `datasets/` e fazia commit todo dia
(`refresh-datasets.yml` e `refresh_tfs.py`). Cada execução também deixava um log em `datasets/logs/`. O repositório
crescia sem parar, e as fontes que só respondem na rede do Governo dependiam de alguém rodar o pipeline à mão.

O BI vai para a nuvem do Governo, que alcança a rede interna. Ali o servidor consegue falar direto com todas as fontes.

## Decisão

- O servidor do BI consulta Matomo, GA4 e os bancos do MS Digital e do Portal Único **a cada visita**,
  em `src/lib/server/*-live.ts`. Páginas com esses dados são `force-dynamic`.
- Cada consulta fica **15 minutos só em memória** (`src/lib/server/cache.ts`, no máximo 500 chaves). Falha não fica no
  cache. Nada é gravado em disco nem no Git.
- Cada função ao vivo devolve **o mesmo tipo** que o JSON antigo, inclusive `BreakdownPorPeriodo<T>` com
  `dia/semana/mes/ano` (`porPeriodoFixo`). Clients e abas não mudaram.
- Fonte fora do ar: a tela dela mostra aviso (`EmptyCard`) e as outras seguem. Menu lateral e listas auxiliares caem
  para vazio (`sitesOuVazio`, `orgaosComErroOuVazio`, `relacaoCartasOuVazia`).
- Planilhas e listas mantidas à mão continuam em `datasets/` como JSON (censo, inventário de sistemas, rede, smartpass,
  catálogo do app, plano IOSPD, contrato/UST/financeiro do TFS, perfis do Portal Único, lista de sistemas integrados).
  Quem muda a planilha roda o `build_*.py` e commita.
- As regras de transformação foram portadas de Python para TypeScript (`matomo-transform.ts`, `tfs-transform.ts`,
  `bancos-transform.ts`), com testes. O código Python das fontes ao vivo saiu do repositório.
- Variáveis de conexão têm prefixo próprio (`CARTAS_*`, `CONTROLADOR_*`, `MSDIGITAL_*`, `TFS_*`). Nomes genéricos
  como `PORT` e `USER` colidem com variáveis do servidor.

## Consequências

- O repositório para de crescer com dados. Os JSON antigos ficam no histórico do Git.
- A primeira visita depois de 15 minutos espera as consultas: cerca de 1–3 s na maioria das telas; a contagem de
  cidadãos do Portal Único leva cerca de 20 s no banco.
- Se uma fonte cair, a tela dela fica sem número até a fonte voltar: não há mais cópia.
- Credenciais do TFS e dos bancos passam a morar no servidor da nuvem. Recomenda-se usuário de banco só de leitura.
- O GA4 limita pedidos simultâneos: o cliente faz no máximo 5 por vez e tenta de novo quando recebe 429.
- A tarefa agendada que regravava os quadros do TFS (`refresh_tfs.py`) saiu. Para manter o dashboard "Visão do
  Secretário" no TFS, a tarefa agendada passa a chamar `python -m src.painel --apply` no repo `lancar-demandas-xvia`,
  que lê `projeto-xvia/secretario.json`.
- Os testes do X-VIA usam um backlog sintético (`src/lib/tfs-amostra.ts`), nunca cópia do TFS.

## Adendo 11/12/2026 — retrato fixo

Carta de Serviços (`/servicos`), Avaliação da carta e Relatório X-VIA voltaram a ler JSON em `datasets/`
(`cartas/`, `tfs/v1/{itens,sprints,painel-time}` e `matomo/v1/acessos-cartas-ate-2026-10-21.json`), para as abas
não ficarem vazias fora da rede do Governo. `python data-platform/run.py --domain cartas,qualidade,tfs` regera os
arquivos, à mão; nada roda sozinho nem commita. Os acessos às cartas por período em `/servicos` seguem ao vivo.
