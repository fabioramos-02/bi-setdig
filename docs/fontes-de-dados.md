# Fontes de dados do BI SETDIG

**Fonte única** para responder "de onde vem esse número?". Cada fonte e cada pasta de `datasets/` tem uma seção aqui: o que é,
de onde sai, quem mantém, como atualiza, que telas usa e o que o dado **não** diz. O `catalog.json` guarda a data
de cada publicação; este documento guarda o contexto. O teste `src/lib/fontes-de-dados.test.ts` falha se uma fonte
ou um dataset do `catalog.json`, ou uma pasta de `datasets/`, ficar sem menção aqui.

**Regra (AGENTS.md):** dataset novo, fonte nova ou mudança de origem → atualizar esta página no mesmo commit.

Legenda de atualização (ADR-019, desde 12/2026):

- **Ao vivo** — o servidor do BI consulta a fonte a cada visita e guarda a resposta 15 minutos só na memória
  (`src/lib/server/cache.ts`). Nada vai para disco nem para o Git. Fonte fora do ar = a tela avisa e as outras seguem.
  Matomo, TFS e bancos só respondem na rede do Governo: o BI roda na nuvem do Governo. Variáveis em `.env.example`.
- **Retrato fixo** — `python data-platform/run.py --domain <cartas|qualidade|tfs>`, rodado à mão na rede da SETDIG,
  grava o JSON em `datasets/`; quem roda confere e commita. Nada roda sozinho. A tela mostra a data do retrato.
- **Planilha ou arquivo** — script `data-platform/build_*.py` lê um xlsx mantido por alguém; roda quando a planilha muda.
- **Editado à mão** — JSON mantido direto no repo.

Telas: caminho da página no BI (ex. `/analytics/portal-ms`).

---

## matomo

- **O que é:** visitas ao portal ms.gov.br e aos sites do Estado (páginas, buscas, serviços, aparelhos, cidades, horário).
- **Origem:** ferramenta de medição de visitas do Estado (`webanalytics.ms.gov.br`). Cliente
  `src/lib/server/matomo-client.ts`; relatórios em `matomo-live.ts` (`MATOMO_TOKEN`).
- **Quem mantém:** SETDIG. Dono da configuração da medição: não confirmado.
- **Atualização:** ao vivo. Exceção: `acessos-cartas-ate-2026-10-21`, retrato fixo do período fechado de 01/01 a
  21/10/2026 (antes da falha na contagem), usado no cruzamento com o censo em `/servicos`. O gerador saiu em 12/2026.
- **Datasets:** `acessos-cartas-ate-2026-10-21` (o único arquivo; o resto é consulta ao vivo).
- **Telas:** `/analytics/portal-ms`, `/sites`, `/servicos` (acessos às cartas), `/analytics/ms-digital` (comparação de canais).
- **Limitações:** desde 22/10/2026 a contagem só funciona dentro da rede do Governo ou VPN, então quase todo acesso do
  cidadão fica de fora (TFS #1384498; aviso no topo do Portal Único). A primeira visita depois de 15 minutos espera
  as consultas (alguns segundos).

## ga4

- **O que é:** uso do app MS Digital (telas, serviços, funil, horário, cidades, frequência).
- **Origem:** Google Analytics do app. Cliente `src/lib/server/ga4-client.ts` (OAuth com refresh token, `GOOGLE_*`);
  relatórios em `ga4-live.ts`.
- **Quem mantém:** SETDIG. Dono da medição no app: não confirmado.
- **Atualização:** ao vivo. Sem arquivo em `datasets/`.
- **Telas:** `/analytics/ms-digital`.
- **Limitações:** a tela do app é classificada em serviço contra o catálogo `app` (`lib/servico-app-classifier.ts`);
  o que não casa aparece como não identificado. O Google limita pedidos simultâneos: no máximo 5 por vez.

## msdigital-db

- **O que é:** contas do MS Digital (criadas por dia, idade, cidade, tipo de login, frequência de acesso).
- **Origem:** banco SQL Server do cadastro do MS Digital (`MSDIGITAL_*`). Consulta e contas em
  `src/lib/server/bancos-live.ts` e `bancos-transform.ts`; nomes dos municípios em `data-platform/reference/ibge_ms.json`.
- **Quem mantém:** SETDIG. Dono do banco: não confirmado.
- **Atualização:** ao vivo. Sem arquivo em `datasets/`.
- **Telas:** `/analytics/ms-digital`.
- **Limitações:** total histórico, não reage ao filtro de período. Lê ~380 mil contas por consulta (cerca de 3 s).
  O CPF não sai do banco.

## app

- **O que é:** catálogo dos serviços do app MS Digital (categoria, nativo ou web, ativo, link) e o mapa categoria → órgãos.
- **Origem:** planilha `Total de serviços do app.xlsx` → `data-platform/build_catalogo.py`; links por
  `enriquecer_catalogo_com_url.py`. `categoria-orgaos.json` é editado à mão.
- **Quem mantém:** SETDIG.
- **Atualização:** planilha ou arquivo, quando a planilha muda.
- **Datasets:** `catalogo-servicos`, `categoria-orgaos` (fora do `catalog.json`).
- **Telas:** `/analytics/ms-digital`.
- **Limitações:** só ~83% dos serviços web têm link cadastrado.

## cartas

- **O que é:** inventário das cartas de serviço do portal (órgão, categoria, digital, link do sistema), histórico de
  revisões e os erros e avaliações que o cidadão registra na carta.
- **Origem:** banco Postgres do Portal/Admin (`admin_prd`, `CARTAS_*`). Extratores `data-platform/extract/cartas.py`
  (inventário, atualizações e etapas do censo) e `extract/qualidade.py` (erros e percepção); regras em
  `transform/servicos_cartas.py` e `transform/qualidade.py`.
- **Quem mantém:** órgãos cadastram as cartas; SETDIG extrai.
- **Atualização:** retrato fixo (`run.py --domain cartas`, `--domain qualidade`). Não atualiza sozinho.
- **Datasets:** `inventario-resumo`, `inventario-por-orgao`, `inventario-por-categoria`, `inventario-relacao`,
  `atualizacoes-por-ano`, `atualizacoes-diarias`, `erros-resumo`, `erros-por-orgao`, `erros-evolucao-mensal`,
  `erros-relacao`, `percepcao-resumo`, `percepcao-por-orgao`.
- **Telas:** `/servicos`, `/avaliacao-carta`, `/analytics/portal-ms` (nome e órgão das páginas, ADR-012; formulários
  digitais na aba Ecossistema Digital), menu lateral (órgãos do filtro da avaliação).
- **Limitações:** texto livre do cidadão é truncado; quem reportou nunca é extraído (dado pessoal).
  Formulários digitais = carta ativa cujo `urlExterno` leva a `ms.gov.br/workspace/formularios/` (`lib/ecossistema.ts`).

## portal-unico

- **O que é:** login único do Estado (Gov.BR): cidadãos que já entraram, sistemas que usam o login e sistemas que usam
  a assinatura Gov.BR.
- **Origem:** banco Postgres `controlador_prd` (autenticação do Portal Único, `CONTROLADOR_*`), lido ao vivo em
  `src/lib/server/bancos-live.ts` (cidadãos que já entraram, total de sistemas, sistemas com assinatura).
  `aplicacoes-oauth-relacao` é uma lista editada à mão (nome do sistema + ambiente deduzido do nome:
  HOM/HOMOLOGAÇÃO/PREPRODUCAO → homologação, TESTE → teste, resto → produção). `catalogo-perfis` é editado à mão:
  perfis (Cidadão, Servidor, Empresa, Gestão Pública) e os serviços de cada um; o número de acessos vem ao vivo.
- **Quem mantém:** SETDIG (lista nomeada e catálogo de perfis).
- **Atualização:** ao vivo; a lista nomeada e o catálogo de perfis, editados à mão.
- **Datasets:** `aplicacoes-oauth-relacao`, `catalogo-perfis` (fora do `catalog.json`).
- **Telas:** `/analytics/portal-ms` (Visão Geral e Ecossistema Digital), `/analytics/ms-digital`.
- **Limitações:** "cidadão que usa" = quem fez ao menos um login (ADR-013). Não há campo de órgão no cadastro de sistemas:
  a aba Ecossistema deduz o órgão da sigla no nome do sistema (`orgaoDoNome` em `lib/ecossistema.ts`).
  A lista nomeada pode ficar atrás do total do banco. A contagem de cidadãos leva cerca de 20 s no banco.

## tfs

- **O que é:** backlog do projeto X-VIA (itens, sprints, quadro do time) e os números do contrato (UST, financeiro,
  órgãos e pontos focais).
- **Origem:** TFS on-prem (`tfs.sgi.ms.gov.br`, consultas em `Shared Queries/BI SETDIG`), extrator
  `data-platform/extract/tfs.py` com `TFS_PAT` e regras em `transform/tfs.py` (ADR-014). As consultas salvas são criadas
  por `data-platform/scripts/criar_queries_tfs.py`. Catálogos de UST, contrato, financeiro e ETP: JSON editados à mão
  a partir do contrato, do TR e do ETP; `stakeholders` gerado do vault por `scripts/stakeholders_do_vault.py`.
- **Quem mantém:** SGD/SETDIG (backlog e contrato).
- **Atualização:** backlog, sprints e quadro do time: retrato fixo (`run.py --domain tfs`), não atualiza sozinho;
  os demais, editados à mão.
- **Datasets:** `itens`, `sprints`, `painel-time`, `catalogo-ust`, `catalogo-ust-xvia`, `contrato`, `financeiro`,
  `etp-ust`, `stakeholders`.
- **Telas:** `/projeto-xvia`.
- **Limitações:** o TFS só responde na rede do Governo (de fora devolve tela de login). A tela `projeto-xvia/secretario.json`,
  lida pelo `painel.py` do repo `lancar-demandas-xvia`, sai do mesmo retrato.

## censo

- **O que é:** Censo de serviços digitais (maturidade declarada pelos órgãos) e as etapas reais das cartas de nível 4.
- **Origem:** planilha consolidada do censo (`PGD_MS_Censo_Servicos_CONSOLIDADO_com_acesso.xlsx`, pasta SGD da rede) →
  `build_censo.py`; etapas pelo banco das cartas → `build_etapas_n4.py` (VPN).
- **Quem mantém:** órgãos respondem; SGD consolida.
- **Atualização:** planilha ou arquivo, a cada rodada do censo.
- **Datasets:** `censo`, `etapas-n4`.
- **Telas:** `/censo-digital`, `/rede`, `/servicos`, página inicial.
- **Limitações:** autodeclarado (ADR-015, ADR-016). Detalhe em `datasets/censo/README.md` e `docs/censo-maturidade.md`.

## inventario-sistemas

- **O que é:** inventário dos sistemas do Estado (modelo Racional Gartner), órgãos, indicações e pendências.
- **Origem:** planilha consolidada dos inventários enviados pelos órgãos → `build_inventario_sistemas.py` (xlsx fora do Git).
- **Quem mantém:** órgãos enviam; SETDIG consolida.
- **Atualização:** planilha ou arquivo, quando chega versão nova.
- **Datasets:** `sistemas`, `orgaos`, `indicacoes`, `pendencias`, `meta`.
- **Telas:** `/inventario-sistemas`, `/rede`.
- **Limitações:** ver `docs/inventario-sistemas.md`.

## rede

- **O que é:** Rede de Transformação Digital: órgãos, pontos focais, presenças, PTD e sistemas no login da EDS.
- **Origem:** planilhas da Ari na rede (`\\s0101\SGD\13- Rede de TD`) → `build_rede.py` (xlsx fora do Git).
- **Quem mantém:** Ari (SETDIG).
- **Atualização:** planilha ou arquivo, sob demanda.
- **Datasets:** `orgaos`, `pontos-focais`, `presencas`, `ptd`, `login-eds`.
- **Telas:** `/rede`.
- **Limitações:** ver `docs/rede-transformacao-digital.md`.

## smartpass

- **O que é:** migração dos sistemas dos órgãos para o login SmartPass, por ambiente.
- **Origem:** repo `integracao-smartpass` (fichas por órgão e sistema) → `python smartpass.py exportar-bi <bi-setdig>`.
- **Quem mantém:** SETDIG.
- **Atualização:** planilha ou arquivo (export do outro repo), sob demanda. Fora do `catalog.json`.
- **Datasets:** `integracoes`.
- **Telas:** `/rede` (aba SmartPass).

## plano-iospd

- **O que é:** Plano de Ações IOSPD 2027 (ABEP) e ranking das UFs no IOSPD 2026.
- **Origem:** copiado do repo `abep` e do site antigo `plano-iospd-2027-ms` (09/12/2026). Ver `datasets/plano-iospd/README.md`.
- **Quem mantém:** SETDIG.
- **Atualização:** editado à mão. Fora do `catalog.json`.
- **Datasets:** `operational-plan`, `ranking-ufs`.
- **Telas:** `/abeptic`.
- **Limitações:** tem contato dos pontos focais: página atrás da senha do BI.
