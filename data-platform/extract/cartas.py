"""Cliente Postgres (Cartas de Serviço) — exige VPN da SETDIG.

Fora da VPN, `get_inventory_count()` levanta exceção — quem chama decide se
aborta ou registra "fonte indisponível" no log de execução (ver
data-platform/publish/writer.py).
"""
from __future__ import annotations

import os

import psycopg2
from dotenv import load_dotenv

load_dotenv()


def _connection_url() -> str:
    host = os.getenv("CARTAS_HOST", "localhost")
    port = os.getenv("CARTAS_PORT", "5432")
    user = os.getenv("CARTAS_USER", "")
    password = os.getenv("CARTAS_PASSWORD", "")
    database = os.getenv("CARTAS_BANCO", "postgres")
    return f"postgresql://{user}:{password}@{host}:{port}/{database}"


_INVENTARIO_SQL = """
    SELECT s.id, s.titulo, s.slug, s.nome_popular, s.ativo, s.digital, s.online,
           s.agendavel, s.acesso_externo, s.url_externo, s.publico,
           s.publico_especifico, s.custo, s.tempo_total, s.tipo_tempo,
           s.destaque, s.updated_at, s.created_at,
           o.nome AS orgao, o.sigla AS orgao_sigla, st.nome AS setor,
           t.slug AS categoria_slug
    FROM gerenciamento_servicos s
    JOIN gerenciamento_setor st ON s.setor_id = st.id
    JOIN gerenciamento_orgaos o ON st.orgao_id = o.id
    LEFT JOIN gerenciamento_temas t ON s.tema_id = t.id
"""


_JORNADA_SQL = """
    SELECT s.slug, s.url_externo, s.acesso_externo, s.link_integrado,
           j.ordem, j.titulo, j.conteudo, j.canal_prestacao
    FROM gerenciamento_servicos s
    LEFT JOIN gerenciamento_jornada j ON j.servico_id = s.id
    WHERE s.slug = ANY(%s)
    ORDER BY s.slug, j.ordem
"""


# Histórico das cartas ativas: cada criação, edição, revisão ou mudança de etapa
# aprovada gera 1 registro datado em gerenciamento_historicoservico (pedido da
# Ari, 10/11/2026). Pendentes e recusados não chegaram ao Portal: ficam de fora.
# Só precisamos saber dia + carta + se a ação foi revisão — o volume bruto de
# alterações gerava confusão no BI de gestão, então saiu até da extração.
_HISTORICO_SQL = """
    SELECT o.nome AS orgao, o.sigla AS orgao_sigla, h.servico_id,
           h.created_at::date AS dia, h.acao
    FROM gerenciamento_historicoservico h
    JOIN gerenciamento_servicos s ON s.id = h.servico_id
    JOIN gerenciamento_setor st ON s.setor_id = st.id
    JOIN gerenciamento_orgaos o ON st.orgao_id = o.id
    WHERE h.aprovado AND s.ativo AND s.titulo IS NOT NULL
    GROUP BY 1, 2, 3, 4, 5
"""


def _query(sql: str, params: tuple | None = None) -> list[dict]:
    # client_encoding explícito: sem isso, psycopg2 nesta máquina negocia um
    # encoding que corrompe acento (Ag�ncia, Sa�de) mesmo com o banco em
    # UTF-8 — achado ao inspecionar orgao/conteudo publicados com "�".
    conn = psycopg2.connect(_connection_url(), connect_timeout=10, client_encoding="utf8")
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            colunas = [d[0] for d in cur.description]
            return [dict(zip(colunas, row)) for row in cur.fetchall()]
    finally:
        conn.close()


def get_inventario() -> list[dict]:
    """Cartas de serviço + órgão + setor + categoria — base do domínio Serviços
    (ADR-005). `created_at` alimenta "Novos Serviços"; `setor` (nome da unidade)
    alimenta a análise de setor mais demandado."""
    return _query(_INVENTARIO_SQL)


def get_jornadas(slugs: list[str]) -> list[dict]:
    """Etapas (`gerenciamento_jornada`) das cartas pedidas, 1 linha por etapa
    (carta sem etapa vem com 1 linha de etapa nula), + campos do botão
    "Acessar serviço". `canal_prestacao` = ["Online"] / ["Presencial"] por etapa."""
    return _query(_JORNADA_SQL, (slugs,))


def get_historico() -> list[dict]:
    """Histórico de ações aprovadas nas cartas ativas, por órgão, carta, dia e tipo de ação
    (para contar cartas alteradas e cartas revisadas distintas; o volume de alterações
    não é mais exposto)."""
    return _query(_HISTORICO_SQL)
