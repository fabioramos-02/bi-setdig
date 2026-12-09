# Painel Rede — design (09/12/2026)

## Intenção

Pedido da Duda (áudio de 09/12/2026) para o **Bob, secretário-executivo**: ver num lugar só como cada órgão está na Rede
de Transformação Digital (RTD, Decreto 16.713/2025). Pergunta que o painel responde em segundos:

> A Rede está andando? Quais órgãos estão engajados e quais estão parados, com a pactuação do PTD em 10/03/2027?

Unidade de análise: **o órgão** (~40 órgãos do Executivo).

## Metas
- Matriz órgão × marcos da Rede, mostrando quem está atrasado e em quê.
- Ficha por órgão reunindo o que o BI já sabe dele, para o Bob abrir antes de uma conversa.
- Pontos focais e presença nos encontros num lugar só.
- Ari mantém as planilhas; o BI puxa **quando pedirem** (não é recorrente).

## Não-metas
- Rotina diária ou automática de atualização.
- Monitorar o Diário Oficial (fica para depois, se der para automatizar; não confirmado).
- NPS do II Encontro e Pesquisa de Evolução Digital 25/26 (fase 2).
- Editar dado pela tela do BI.

## Anti-metas
- **Nota única de engajamento** ou ranking de órgãos: esconde o motivo e vira disputa. A matriz mostra os marcos crus.
- Contato da pessoa errado sem a data da informação: todo dado mostra de quando é.
- Painel que a Ari não consegue alimentar sozinha.

## Abordagens consideradas
| | O que entra | Trade-off |
|---|---|---|
| **A. MVP com o que existe (escolhida, Fabio 09/12)** | matriz, ficha do órgão, pontos focais, encontros, PTD por planilha nova da Ari | PTD começa vazio e enche conforme a Ari atualiza |
| B. Completo de uma vez | A + Diário Oficial + NPS + Pesquisa de Evolução | demora para o Bob ver algo; D.O. sem automação confirmada |
| C. Só lista de pontos focais | contatos e D.O. | não responde se a Rede anda; vira agenda |

## Fluxo de dados (decidido: sob demanda)
```
Ari atualiza planilhas em \\s0101\SGD\13- Rede de TD\BI\
        │  (quando precisar)
Fabio pede "atualiza a Rede no BI"
        │
python data-platform/build_rede.py [pasta]   ← lê, confere, publica
        │
datasets/rede/v1/*.json → commit → push → Vercel
```
Mesmo molde de `build_censo.py` e `build_inventario_sistemas.py`. Linha com órgão que não bate com o cadastro **não entra
e vira aviso** no fim da execução (nada some calado).

## Fontes
| Marco | Fonte | Situação |
|---|---|---|
| Ponto focal nomeado (titular/suplente) | `Nomeação P.F\Pontos Focais da Rede de Transformação Digital _ março_2026.xlsx`, aba "Pontos Focais dados todos 20.07" | existe |
| Publicado no D.O. | mesma planilha, coluna "D.O" | existe |
| No grupo de WhatsApp | mesma planilha, coluna "Está no Grupo?" | existe |
| Presença no I e II Encontro | listas em Word/PDF (`I Encontro RTD MS\`, `II Encontro RTD MS\`) | **converter uma vez** para planilha-modelo |
| Respondeu o inventário | `datasets/inventario-sistemas/v1/orgaos.json` (`enviouInventario`) | já no BI |
| Respondeu o censo | `datasets/censo/v2/censo.json` | já no BI |
| Integrou o login (SmartPass) | repo `D:\SETDIG\2026\Projetos\integracao-smartpass` (fichas `orgaos/<orgao>/<sistema>/`) → `datasets/smartpass/v1/integracoes.json` | exportar |
| PTD | **planilha nova** para a Ari: órgão, situação (não iniciou / em elaboração / pactuado), data, link | criar modelo |

**Planilhas-modelo** (pasta `13- Rede de TD\BI\`): `presencas.xlsx` (evento, data, órgão, nome) e `ptd.xlsx`. A de
pontos focais continua sendo a que a Ari já usa. Cada modelo tem uma aba "Leia-me" com as colunas e os valores aceitos.

## Cadastro único de órgãos
Cada fonte escreve o órgão de um jeito (censo `CGE`, inventário `CGE-MS`; `PGE` × `PGEMS`). Criar
`data-platform/reference/orgaos_rede.py`: sigla canônica, nome, e a lista de grafias aceitas. É a chave de todo
cruzamento. Começa pelos órgãos da planilha de pontos focais.

## Telas (rota `/rede`, item "Rede" no menu, grupo Governança Estratégica)
1. **Topo — 4 números:** órgãos com ponto focal / total; com nomeação no D.O.; presença no último encontro; PTD
   iniciados ou pactuados / total, com dias até 10/03/2027.
2. **Aba Visão geral — matriz de engajamento:** linha = órgão, colunas = PF, D.O., Encontros (n/2), Inventário, Censo,
   Login, PTD. Ordenada de quem tem menos marcos para quem tem mais. Sigla leva à ficha.
3. **Aba Pontos focais:** tabela titular/suplente, cargo, contato, D.O., grupo; órgãos sem indicação no fim.
4. **Aba Encontros:** presença por órgão em cada encontro.
5. **Aba PTD:** situação por órgão.
6. **Aba SmartPass:** sistemas × ambientes (ver seção do login).
7. **Ficha `/rede/<sigla>`:** ponto focal e contato, presença, PTD, inventário (sistemas), censo (serviços e % online),
   login. Cada bloco com a data da fonte e link para o painel completo.

Contato pessoal fica atrás da senha do BI (já ligada em produção). Linguagem simples, sem termo técnico na tela; parte
do celular (375px).

## Login = SmartPass, e o painel do SmartPass vem para o BI (Fabio, 09/12/2026)
"Integrou o login" é a **migração para o SmartPass**. O painel de acompanhamento que ia ser uma página HTML local do
repo `integracao-smartpass` (design `docs/superpowers/specs/2026-12-07-painel-design.md` de lá, PBI #1387798, Task
#1387799) passa a ser parte do painel Rede. Regra geral registrada em `lancar-demandas-xvia/docs/regras/paineis-relatorios.md`:
indicador e painel novo nascem no BI SETDIG.

- **No repo `integracao-smartpass`:** comando novo `python smartpass.py exportar-bi <pasta-do-bi>` escreve
  `datasets/smartpass/v1/integracoes.json`: por sistema, órgão (sigla), nome, e o status de cada ambiente (local, des,
  hom, prod ou "Não solicitado") com a data da última mudança. **Sem** nome, e-mail, telefone, client secret nem link
  do segredo. Roda sob demanda, como o resto.
- **No BI:** coluna "Login" da matriz = o órgão tem ao menos um sistema liberado para produção (●), em andamento (◐)
  ou nenhum (○). Aba **SmartPass** no `/rede`: uma linha por órgão/sistema, colunas Local, Desenvolvimento, Homologação,
  Produção (o quadro 3 do protótipo de lá) e os números da migração.
- **Fica no terminal do Fabio** (não vem para o BI): a cobrança — link do segredo não aberto, vencido, status parado
  (`acompanhar` e `lembrar`). É operacional e lida com segredo e contato.

## Escolhas minhas (corrigíveis)
- **Total de órgãos** = órgãos da planilha de pontos focais + os "sem indicação" do vault
  (`10-conhecimento/setdig/rede-transformacao-digital.md`). Empresas públicas (MSGÁS, SANESUL), de indicação opcional,
  aparecem à parte e não entram no total.
- **"Último encontro"** = II Encontro (26/11/2026).
- **Presença** conta o órgão (alguém do órgão foi), não a pessoa.
- Documento em `docs/rede-transformacao-digital.md`, como os outros temas do repo.

## Achados ao ler as fontes (09/12)
- Planilha de pontos focais: 40 órgãos (coluna A), titular e suplente em linhas separadas, "D.O" Sim/Não, grupo Sim/não
  (com variação de caixa e espaço). Grafias a normalizar: `CGE MS`, `PGE MS`, `SED MS`, `SEFAZ MS`, `SEGOV MS`,
  `SEJUSP/CGP`, `FERTEL - Educativa MS`, `MSGÁS`, `Casa Civil`.
- **Presença não existe em dado:** o Word das listas é o modelo em branco; o I Encontro tem só o PDF escaneado
  com assinatura; o II não tem lista assinada na pasta (a ata diz que ela não veio). A presença passa a vir de
  `presencas.xlsx` preenchida pela Ari (modelo já com os 40 órgãos e os dois encontros, coluna "Foi?").

## Plano
1. **Cadastro de órgãos** — `data-platform/reference/orgaos_rede.py` (sigla canônica, nome, grafias, `empresa_publica`)
   e `normalizar_orgao()`; teste com as grafias das 4 fontes.
2. **Modelos para a Ari** — `data-platform/modelos_rede.py` gera `presencas.xlsx` e `ptd.xlsx` (com aba Leia-me) numa
   pasta `13- Rede de TD\BI\` (criar a pasta na rede só com ok do Fabio).
3. **SmartPass** — no repo `integracao-smartpass`: `smartpass.py exportar-bi <pasta-do-bi>` → `datasets/smartpass/v1/
   integracoes.json` (órgão, sistema, status por ambiente; sem contato nem segredo) + teste.
4. **Build** — `data-platform/build_rede.py [pasta]` com regras em `transform/rede.py` (+ teste): pontos focais,
   presenças e PTD (se existirem) → `datasets/rede/v1/{orgaos,pontos-focais,presencas,ptd}.json`; avisa linhas com
   órgão desconhecido.
5. **Lógica** — `src/lib/rede.ts` (marcos por órgão juntando rede + inventário + censo + smartpass, KPIs, ordenação) +
   `rede.test.ts`; leitores em `src/lib/data.ts`.
6. **Telas** — `/rede` (KPIs, abas Visão geral/Pontos focais/Encontros/PTD/SmartPass) e `/rede/[sigla]`; menu "Rede",
   card na Home, linha no llms.txt.
7. **Conferir e publicar** — lint, test, build, navegador (375px); commit e push com ok; TFS: PBI do painel Rede
   (revisar-item antes) e fechamento da #1387799.

## Fica para o construtor
Componentes do DS (reusar `MetricCard`, `Tabs`, `RelatorioCapa`, `DataTable`), cores da matriz, testes da lógica em
`src/lib/rede.ts` + `rede.test.ts`, README em `datasets/rede/`.
