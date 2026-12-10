# Fontes de dados do BI SETDIG

**Fonte única** para responder "de onde vem esse número?". Cada pasta de `datasets/` tem uma seção aqui: o que é,
de onde sai, quem mantém, como atualiza, que telas usa e o que o dado **não** diz. O `catalog.json` guarda a data
de cada publicação; este documento guarda o contexto. O teste `src/lib/fontes-de-dados.test.ts` falha se uma fonte
ou um dataset do `catalog.json`, ou uma pasta de `datasets/`, ficar sem menção aqui.

**Regra (AGENTS.md):** dataset novo, fonte nova ou mudança de origem → atualizar esta página no mesmo commit.

Legenda de atualização:

- **Automática na rede** — tarefa agendada no PC da SETDIG (`data-platform/refresh_tfs.py`, "BI SETDIG - refresh TFS"),
  que roda `run.py --domain ...`, commita e a Vercel republica.
- **Automática no GitHub** — `.github/workflows/refresh-datasets.yml` (`run.py --sem-vpn`), todo dia.
- **À mão na rede** — só responde na rede do Governo ou VPN (`FONTES_VPN` em `data-platform/run.py`):
  `python data-platform/run.py --domain <domínio>` e commit dos JSON.
- **Planilha ou arquivo** — script `data-platform/build_*.py` lê um xlsx mantido por alguém; roda quando a planilha muda.
- **Editado à mão** — JSON mantido direto no repo.

Telas: caminho da página no BI (ex. `/analytics/portal-ms`).

---

## matomo

- **O que é:** visitas ao portal ms.gov.br e aos sites do Estado (páginas, buscas, serviços, aparelhos, cidades, horário).
- **Origem:** ferramenta de medição de visitas do Estado (`webanalytics.ms.gov.br`). Extrator `data-platform/extract/matomo.py`.
- **Quem mantém:** SETDIG (extração). Dono da configuração da medição: não confirmado.
- **Atualização:** automática na rede, diária (domínios `matomo`, `matomo_perfil`, `matomo_perfil_filtro`,
  `matomo_eventos_perfil`, `matomo_jornada`, `sites`). Saiu do GitHub em 23/11/2026 (só responde na rede interna).
- **Datasets:** `visitas-diarias`, `visitas-resumo`, `navegadores`, `dispositivos`, `horarios`, `geografia`,
  `paginas-mais-acessadas`, `busca`, `busca-total`, `perfil-filtro`, `servicos-mais-acessados`, `demanda-por-orgao`,
  `acessos-cartas`, `eventos-perfil-navegacao`, `portas-entrada`, `fuga-hub`, `fluxo-navegacao`, `sites`;
  `acessos-cartas-ate-2026-10-21` (rodado uma vez por `build_acessos_ate_queda.py`).
- **Telas:** `/analytics/portal-ms`, `/sites`, `/servicos` (acessos às cartas), `/analytics/ms-digital` (comparação de canais).
- **Limitações:** desde 22/10/2026 a contagem só funciona dentro da rede do Governo ou VPN, então quase todo acesso do
  cidadão fica de fora (TFS #1384498; aviso no topo do Portal Único). Breakdowns são do período corrente de quando
  rodou (ADR-007); outro período é buscado ao vivo (ADR-010).

## ga4

- **O que é:** uso do app MS Digital (telas, serviços, funil, horário, cidades, frequência).
- **Origem:** Google Analytics do app. Extrator `data-platform/extract/ga4.py` (OAuth com refresh token).
- **Quem mantém:** SETDIG (extração). Dono da medição no app: não confirmado.
- **Atualização:** automática no GitHub, diária (domínios `ga4`, `ga4_perfil`).
- **Datasets:** `visao-geral`, `plataforma`, `servicos`, `funil`, `horarios`, `geografia`, `frequencia-acesso`.
- **Telas:** `/analytics/ms-digital`.
- **Limitações:** a tela do app é classificada em serviço contra o catálogo `app` (`lib/servico-app-classifier.ts`);
  o que não casa aparece como não identificado.

## msdigital-db

- **O que é:** contas do MS Digital (criadas por dia, idade, cidade, tipo de login, frequência de acesso).
- **Origem:** banco SQL Server do cadastro do MS Digital. Extrator `data-platform/extract/msdigital_db.py`.
- **Quem mantém:** SETDIG (extração). Dono do banco: não confirmado.
- **Atualização:** à mão na rede (`--domain msdigital_db`).
- **Datasets:** `contas-resumo`, `contas-por-ano`, `contas-criadas-por-dia`, `contas-por-faixa-etaria`,
  `contas-por-cidade`, `faixas-de-acesso`, `faixas-de-acesso-por-tipo`, `tipo-login`, `uso-retencao`.
- **Telas:** `/analytics/ms-digital`.
- **Limitações:** total histórico, não reage ao filtro de período.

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
- **Origem:** banco Postgres do Portal/Admin (`admin_prd`). Extratores `data-platform/extract/cartas.py` (inventário e
  atualizações) e `extract/qualidade.py` (erros e percepção).
- **Quem mantém:** órgãos cadastram as cartas; SETDIG extrai.
- **Atualização:** à mão na rede (`--domain cartas`, `--domain qualidade`).
- **Datasets:** `inventario-resumo`, `inventario-por-orgao`, `inventario-por-categoria`, `inventario-relacao`,
  `atualizacoes-por-ano`, `atualizacoes-diarias`, `erros-resumo`, `erros-por-orgao`, `erros-evolucao-mensal`,
  `erros-relacao`, `percepcao-resumo`, `percepcao-por-orgao`.
- **Telas:** `/servicos`, `/avaliacao-carta`, `/analytics/portal-ms` (nome e órgão das páginas, ADR-012; formulários
  digitais na aba Ecossistema Digital), página inicial.
- **Limitações:** texto livre do cidadão é truncado; quem reportou nunca é extraído (dado pessoal).
  Formulários digitais = carta ativa cujo `urlExterno` leva a `ms.gov.br/workspace/formularios/` (`lib/ecossistema.ts`).

## portal-unico

- **O que é:** login único do Estado (Gov.BR): cidadãos que já entraram, sistemas que usam o login e sistemas que usam
  a assinatura Gov.BR.
- **Origem:** banco Postgres `controlador_prd` (autenticação do Portal Único). Extrator
  `data-platform/extract/portal_unico_db.py`. `aplicacoes-oauth-relacao` é uma lista editada à mão (nome do sistema +
  ambiente deduzido do nome: HOM/HOMOLOGAÇÃO/PREPRODUCAO → homologação, TESTE → teste, resto → produção).
- **Quem mantém:** SETDIG (extração e lista nomeada).
- **Atualização:** à mão na rede (`--domain portal_unico_db`); a lista nomeada, editada à mão.
- **Datasets:** `cadastros`, `aplicacoes-oauth`, `sistemas-assinador`, `aplicacoes-oauth-relacao`.
- **Telas:** `/analytics/portal-ms` (Visão Geral e Ecossistema Digital), `/analytics/ms-digital`.
- **Limitações:** "cidadão que usa" = quem fez ao menos um login (ADR-013). Não há campo de órgão no cadastro de sistemas:
  a aba Ecossistema deduz o órgão da sigla no nome do sistema (`orgaoDoNome` em `lib/ecossistema.ts`).
  A lista nomeada pode ficar atrás do total do banco.

## formflow

- **O que é:** lista antiga dos formulários publicados no FormFlow.
- **Origem:** JSON editado à mão (14 títulos, 27/08/2026).
- **Situação:** **sem uso desde 10/12/2026.** Os formulários passaram a sair do inventário de `cartas` (com link da carta
  e do formulário). Pasta e entrada no `catalog.json` podem ser removidas.
- **Datasets:** `formularios`.
- **Telas:** nenhuma.

## tfs

- **O que é:** backlog do projeto X-VIA (itens, sprints, quadro do time) e os números do contrato (UST, financeiro,
  órgãos e pontos focais).
- **Origem:** TFS on-prem (`tfs.sgi.ms.gov.br`, consultas em `Shared Queries/BI SETDIG`), extrator
  `data-platform/extract/tfs.py` (ADR-014). Catálogos de UST, contrato, financeiro e ETP: JSON editados à mão a partir do
  contrato, do TR e do ETP; `stakeholders` gerado do vault por `scripts/stakeholders_do_vault.py`.
- **Quem mantém:** SGD/SETDIG (backlog e contrato).
- **Atualização:** automática na rede, diária (`itens`, `sprints`, `painel-time`); os demais, editados à mão.
- **Datasets:** `itens`, `sprints`, `painel-time`, `catalogo-ust`, `catalogo-ust-xvia`, `contrato`, `financeiro`,
  `etp-ust`, `stakeholders`.
- **Telas:** `/projeto-xvia`.
- **Limitações:** o TFS só responde na rede do Governo (no GitHub devolve tela de login).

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
