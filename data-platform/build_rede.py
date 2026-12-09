"""Painel Rede (Rede de Transformação Digital) a partir das planilhas da Ari.

Fonte manual, sob demanda (não é rotina): a Ari atualiza as planilhas na rede e, quando precisar, alguém roda

    python data-platform/build_rede.py ["\\\\s0101\\SGD\\13- Rede de TD"]

Lê:
- Nomeação P.F\\Pontos Focais da Rede de Transformação Digital*.xlsx (1ª aba): pontos focais, D.O., grupo;
- BI\\presencas.xlsx (se existir): Evento, Data, Órgão, Foi?;
- BI\\ptd.xlsx (se existir): Órgão, Situação (Não iniciou / Em elaboração / Pactuado), Data, Link.

Os xlsx NÃO são versionados (trazem contato). Publica datasets/rede/v1/{orgaos,pontos-focais,presencas,ptd}.json.
Linha com órgão fora do cadastro (transform/rede.py) não entra e aparece como aviso. Design:
docs/rede-transformacao-digital.md. SmartPass vem de outro repo: `python smartpass.py exportar-bi <bi-setdig>`.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent / "transform"))

import openpyxl  # noqa: E402

from publish.writer import publish  # noqa: E402
from rede import cadastro, login_eds, ler_pontos_focais, ler_tabela, montar_presencas, montar_ptd  # noqa: E402

PASTA_PADRAO = Path(r"\\s0101\SGD\13- Rede de TD")


def _linhas(xlsx: Path) -> list[tuple]:
    wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=True)
    ws = next((w for w in wb.worksheets if w.title.lower() != "leia-me"), wb.worksheets[0])
    return list(ws.iter_rows(values_only=True))


def build(pasta: Path) -> tuple[dict[str, list[dict]], list[str]]:
    avisos: list[str] = []
    pf = sorted((pasta / "Nomeação P.F").glob("Pontos Focais da Rede*.xlsx"))
    if not pf:
        raise SystemExit(f"planilha de pontos focais não encontrada em {pasta / 'Nomeação P.F'}")
    pessoas, a = ler_pontos_focais(_linhas(pf[-1]))
    avisos += [f"pontos focais: {x}" for x in a]

    presencas: list[dict] = []
    if (pasta / "BI" / "presencas.xlsx").exists():
        linhas, a = ler_tabela(_linhas(pasta / "BI" / "presencas.xlsx"), {"evento": "Evento", "data": "Data", "foi": "Foi"})
        presencas = montar_presencas(linhas)
        avisos += [f"presenças: {x}" for x in a]
    else:
        avisos.append("presenças: BI\\presencas.xlsx ainda não existe")

    ptd: list[dict] = []
    if (pasta / "BI" / "ptd.xlsx").exists():
        linhas, a = ler_tabela(_linhas(pasta / "BI" / "ptd.xlsx"), {"situacao": "Situa", "data": "Data", "link": "Link"})
        ptd, b = montar_ptd(linhas)
        avisos += [f"PTD: {x}" for x in a + b]
    else:
        avisos.append("PTD: BI\\ptd.xlsx ainda não existe")

    eds, a = login_eds()
    avisos += a
    return {"orgaos": cadastro(), "pontos-focais": pessoas, "presencas": presencas, "ptd": ptd, "login-eds": eds}, avisos


if __name__ == "__main__":
    pasta = Path(sys.argv[1]) if len(sys.argv) > 1 else PASTA_PADRAO
    dados, avisos = build(pasta)
    for nome, linhas in dados.items():
        publish("rede", nome, linhas, version="v1", frequency="manual")
    pf = dados["pontos-focais"]
    print(f"[rede] {len(dados['orgaos'])} órgãos | {len(pf)} pontos focais "
          f"({len({p['orgaoSigla'] for p in pf})} órgãos com indicação) | "
          f"{len(dados['presencas'])} presenças | {len(dados['ptd'])} PTD | {len(dados['login-eds'])} sistemas no login da EDS")
    for aviso in avisos:
        print(f"  aviso: {aviso}")
