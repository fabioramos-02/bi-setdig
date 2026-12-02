"""Acessos às cartas de 01/01 a 21/10/2026, antes da falha na contagem de visitas (TFS #1384498).

Roda uma vez, na rede do Governo ou VPN. Soma mês a mês (o intervalo inteiro dá
erro 500 no servidor); outubro vai dia a dia até 21. Publica lista {slug, visitas}.
"""
from __future__ import annotations

from collections import Counter

from extract import matomo
from publish.writer import publish
from run import _ler_inventario_cartas
from transform.servicos import acessos_por_carta
from validate.rules import validate_rows


def main() -> None:
    inventario = _ler_inventario_cartas()
    periodos = [("month", f"2026-{m:02d}-01") for m in range(1, 10)]
    periodos += [("day", f"2026-10-{d:02d}") for d in range(1, 22)]
    total: Counter[str] = Counter()
    for periodo, data in periodos:
        for linha in acessos_por_carta(matomo.get_page_urls(periodo, data, limit=-1, timeout=180), inventario):
            total[linha["slug"]] += linha["visitas"]
    linhas = [{"slug": s, "visitas": v} for s, v in total.most_common()]
    validate_rows(linhas, required=["slug", "visitas"], non_negative=["visitas"])
    publish("matomo", "acessos-cartas-ate-2026-10-21", linhas, frequency="manual")
    print(len(linhas), sum(total.values()))


if __name__ == "__main__":
    main()
