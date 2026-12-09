# plano-iospd

Plano de Ações IOSPD 2027 (avaliação ABEP), mostrado na página **ABEPTIC** (`/abeptic`).

- `v1/ranking-ufs.json`: nota, posição e selo das 26 UFs no IOSPD 2026 (aba Ranking dos Estados). Copiado em 09/12/2026
  do repo `abep` (`data/nacional.json` e `data/selos.json`), que confere o resultado oficial publicado pela ABEP-TIC. Resultado
  encerrado: só muda no próximo ciclo.
- `v1/operational-plan.json`: resultado oficial 2026, proposta 2027, 5 frentes, pontos focais e a carteira de ações.
- Veio do site separado `plano-iospd-2027-ms` (repo `estimativa-abep`), descontinuado em 12/2026 por decisão da Duda
  (vault `50-decisoes/2026-12-09-plano-iospd-vai-para-o-bi-setdig.md`, TFS #1388853).
- **Como atualizar:** editar o JSON direto aqui e mudar `updatedAt` (data mostrada na página). Não há importador:
  o `scripts/import-data.ts` do repo antigo lia o repo `abep` local e foi aposentado junto.
- Tem contato (e-mail e telefone) dos pontos focais: a página fica atrás da senha do BI.
