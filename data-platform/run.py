"""Gera os JSON estáticos de Carta de Serviços, Avaliação da carta e Relatório X-VIA.

Uso (só na rede da SETDIG; nada roda sozinho nem faz commit):
    python data-platform/run.py                       # as três fontes
    python data-platform/run.py --domain cartas,tfs   # só algumas

Domínios: cartas (inventário e atualizações), qualidade (erros e avaliações), tfs (backlog X-VIA).
O BI lê o resultado em datasets/. Quem rodar confere e commita os JSON à mão.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from publish.writer import publish
from validate.rules import validate_rows


def run_cartas() -> None:
    from extract import cartas
    from transform import servicos_cartas as t_servicos

    raw = cartas.get_inventario()

    resumo = t_servicos.resumo_geral(raw)
    validate_rows([resumo], required=["total", "ativos"], non_negative=["total", "ativos", "inativos", "digitais"])
    out = publish("cartas", "inventario-resumo", [resumo])
    print(f"[cartas] resumo -> {out} ({resumo})")

    orgaos = t_servicos.por_orgao(raw)
    validate_rows(orgaos, required=["orgao", "total"], non_negative=["total", "ativos", "digitais", "percentDigital"])
    out2 = publish("cartas", "inventario-por-orgao", orgaos)
    print(f"[cartas] por-orgao -> {out2} ({len(orgaos)} órgãos)")

    categorias = t_servicos.por_categoria(raw)
    validate_rows(categorias, required=["categoria", "total"], non_negative=["total", "ativos", "digitais", "percentDigital"])
    out3 = publish("cartas", "inventario-por-categoria", categorias)
    print(f"[cartas] por-categoria -> {out3} ({len(categorias)} categorias)")

    relacao = t_servicos.relacao(raw)
    validate_rows(relacao, required=["titulo", "orgao"], non_negative=[])
    out4 = publish("cartas", "inventario-relacao", relacao)
    print(f"[cartas] relacao -> {out4} ({len(relacao)} cartas)")

    hist = cartas.get_historico()
    anos = t_servicos.atualizacoes_por_ano(hist)
    validate_rows(anos, required=["ano", "cartasAlteradas", "cartasRevisadas"], non_negative=["cartasAlteradas", "cartasRevisadas"])
    out5 = publish("cartas", "atualizacoes-por-ano", anos)
    print(f"[cartas] atualizacoes-por-ano -> {out5} ({len(anos)} anos)")

    diarias = t_servicos.atualizacoes_diarias(hist)
    validate_rows(diarias, required=["d", "s", "o", "r"], non_negative=["r"])
    out6 = publish("cartas", "atualizacoes-diarias", diarias)
    print(f"[cartas] atualizacoes-diarias -> {out6} ({len(diarias)} linhas)")


def run_qualidade() -> None:
    from extract import qualidade
    from transform import qualidade as t_qualidade

    erros = qualidade.get_erros()

    resumo = t_qualidade.resumo_erros(erros)
    validate_rows([resumo], required=["total", "atendidos"], non_negative=["total", "atendidos", "pendentes", "tempoMedioResolucaoDias"])
    out = publish("cartas", "erros-resumo", [resumo])
    print(f"[qualidade] erros-resumo -> {out} ({resumo})")

    por_orgao = t_qualidade.por_orgao(erros)
    validate_rows(por_orgao, required=["orgao", "orgaoSigla", "total"], non_negative=["total", "atendidos", "pendentes", "tempoMedioResolucaoDias"])
    out2 = publish("cartas", "erros-por-orgao", por_orgao)
    print(f"[qualidade] erros-por-orgao -> {out2} ({len(por_orgao)} órgãos)")

    evolucao = t_qualidade.evolucao_mensal(erros)
    validate_rows(evolucao, required=["mes"], non_negative=["abertos", "resolvidos"])
    out3 = publish("cartas", "erros-evolucao-mensal", evolucao)
    print(f"[qualidade] erros-evolucao-mensal -> {out3} ({len(evolucao)} meses)")

    relacao = t_qualidade.relacao(erros)
    validate_rows(relacao, required=["id", "servico", "slugServico", "orgao", "orgaoSigla", "atendido", "diasAberto"], non_negative=["diasAberto"])
    out5 = publish("cartas", "erros-relacao", relacao)
    print(f"[qualidade] erros-relacao -> {out5} ({len(relacao)} erros)")

    votos = qualidade.get_votos()
    avaliacoes_info = qualidade.get_avaliacao_informacao()
    percepcao = t_qualidade.resumo_percepcao(votos, avaliacoes_info)
    validate_rows([percepcao], required=["totalVotos", "totalAvaliacoesClareza"], non_negative=["csatMedia", "totalVotos", "clarezaPositivaPct", "totalAvaliacoesClareza"])
    out4 = publish("cartas", "percepcao-resumo", [percepcao])
    print(f"[qualidade] percepcao-resumo -> {out4} ({percepcao})")

    percepcao_orgao = t_qualidade.percepcao_por_orgao(votos, avaliacoes_info)
    validate_rows(percepcao_orgao, required=["orgao", "orgaoSigla", "totalVotos"], non_negative=["totalVotos"])
    out_po = publish("cartas", "percepcao-por-orgao", percepcao_orgao)
    print(f"[qualidade] percepcao-por-orgao -> {out_po} ({len(percepcao_orgao)} órgãos)")


def _ler_dataset(source: str, dataset: str, padrao):
    caminho = Path(__file__).resolve().parent.parent / "datasets" / source / "v1" / f"{dataset}.json"
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else padrao


def run_tfs() -> None:
    """Backlog do projeto X-VIA no TFS (API; só responde na rede do Governo/VPN,
    então roda na máquina da SGD). Snapshot sem filtro de período: o backlog é o estado de hoje.
    Catálogo de UST e stakeholders são datasets manuais já publicados."""
    from extract import tfs
    from transform import tfs as t_tfs

    # Um catálogo por contrato: Governo do Estado (padrão, SGD) e X-VIA. Os dois
    # são colados à mão da tabela de atividades do SCP (ver `fonte` em cada JSON).
    catalogos = [c for c in (_ler_dataset("tfs", "catalogo-ust", None),
                             _ler_dataset("tfs", "catalogo-ust-xvia", None)) if c]
    siglas = {s["sigla"] for s in _ler_dataset("tfs", "stakeholders", [])}

    arvore = tfs.get_arvore()
    itens = t_tfs.montar_itens(arvore, tfs.get_itens(list(arvore)), catalogos, siglas, t_tfs.hoje_utc(),
                               tfs.get_relacoes(list(arvore)))
    validate_rows(itens, required=["id", "tipo", "titulo", "estado", "frente"],
                  non_negative=["ust", "diasSemAtualizar"])
    publish("tfs", "itens", itens)
    print(f"[tfs] itens -> {len(itens)} work items")

    sprints = t_tfs.montar_sprints(tfs.get_sprints())
    validate_rows(sprints, required=["sprint", "inicio", "fim", "situacao"], non_negative=[])
    publish("tfs", "sprints", sprints)
    print(f"[tfs] sprints -> {[s['nome'] for s in sprints]}")

    # Dashboard do time: roda a consulta de cada card/gráfico (ADR-014, adendo 2026-11).
    painel = []
    for w in sorted(filter(None, map(t_tfs.ler_widget, tfs.get_dashboard())), key=lambda w: w["ordem"]):
        ids = tfs.ids_da_query(w["queryId"])
        linha = {"titulo": w["titulo"], "tipo": "grafico" if w["groupBy"] else "numero", "total": len(ids)}
        if w["groupBy"]:
            valores = [it["fields"].get(w["groupBy"]) for it in tfs.get_itens(ids, [w["groupBy"]])]
            linha["grupos"] = t_tfs.agrupar(valores, w["groupBy"])
        painel.append(linha)
    validate_rows(painel, required=["titulo", "tipo", "total"], non_negative=["total"])
    publish("tfs", "painel-time", painel)
    print(f"[tfs] painel-time -> {[(p['titulo'], p['total']) for p in painel]}")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--domain", type=str, help="Domínios separados por vírgula: cartas, qualidade, tfs")
    args = parser.parse_args()

    todas_as_funcoes = [("cartas", run_cartas), ("qualidade", run_qualidade), ("tfs", run_tfs)]
    if args.domain:
        todas_as_funcoes = [item for item in todas_as_funcoes if item[0] in args.domain.split(",")]
        if not todas_as_funcoes:
            print(f"Domínio {args.domain} não encontrado.")
            sys.exit(1)

    falhas = []
    for nome, fn in todas_as_funcoes:
        try:
            fn()
        except Exception as exc:  # noqa: BLE001 — fonte indisponível não derruba as outras
            print(f"[{nome}] FALHOU: {exc}")
            falhas.append(nome)
    if falhas:
        print(f"Fontes que falharam: {falhas}")
        sys.exit(1)
