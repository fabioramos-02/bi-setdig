"""Rede de Transformação Digital (RTD, Decreto 16.713/2025) -> datasets/rede/v1.

Cadastro único de órgãos (a chave de todo cruzamento do painel Rede) e as regras para ler as
planilhas que a Ari mantém em \\\\s0101\\SGD\\13- Rede de TD. Quem lê os xlsx e publica é
data-platform/build_rede.py. Design: docs/rede-transformacao-digital.md.
"""
from __future__ import annotations

import re
import unicodedata

# sigla canônica -> (nome, empresa pública). Os 40 órgãos da planilha de pontos focais (03/2026).
# Empresa pública tem indicação opcional: aparece à parte e não entra no total.
ORGAOS: dict[str, tuple[str, bool]] = {
    "AEM": ("Agência Estadual de Metrologia", False),
    "AGEHAB": ("Agência de Habitação Popular", False),
    "AGEMS": ("Agência Estadual de Regulação de Serviços Públicos", False),
    "AGEPEN": ("Agência Estadual de Administração do Sistema Penitenciário", False),
    "AGEPREV": ("Agência de Previdência Social", False),
    "AGESUL": ("Agência Estadual de Gestão de Empreendimentos", False),
    "AGRAER": ("Agência de Desenvolvimento Agrário e Extensão Rural", False),
    "CASACIVIL": ("Secretaria de Estado da Casa Civil", False),
    "CBMMS": ("Corpo de Bombeiros Militar", False),
    "CGE": ("Controladoria-Geral do Estado", False),
    "DETRAN": ("Departamento Estadual de Trânsito", False),
    "ESCOLAGOV": ("Fundação Escola de Governo", False),
    "FADEB": ("Fundação de Apoio e Desenvolvimento à Educação Básica", False),
    "FCMS": ("Fundação de Cultura", False),
    "FERTEL": ("Fundação Estadual Jornalista Luiz Chagas de Rádio e Televisão", False),
    "FUNDECT": ("Fundação de Apoio ao Desenvolvimento do Ensino, Ciência e Tecnologia", False),
    "FUNDESPORTE": ("Fundação de Desporto e Lazer", False),
    "FUNDTUR": ("Fundação de Turismo", False),
    "FUNSAU": ("Fundação Serviços de Saúde", False),
    "FUNTRAB": ("Fundação do Trabalho", False),
    "IAGRO": ("Agência Estadual de Defesa Sanitária Animal e Vegetal", False),
    "IMASUL": ("Instituto de Meio Ambiente", False),
    "JUCEMS": ("Junta Comercial do Estado", False),
    "MSGAS": ("Companhia de Gás do Estado", True),
    "PCMS": ("Polícia Civil", False),
    "PGE": ("Procuradoria-Geral do Estado", False),
    "PMMS": ("Polícia Militar", False),
    "SAD": ("Secretaria de Estado de Administração", False),
    "SANESUL": ("Empresa de Saneamento", True),
    "SEAD": ("Secretaria de Estado de Assistência Social e Direitos Humanos", False),
    "SEC": ("Secretaria de Estado da Cidadania", False),
    "SED": ("Secretaria de Estado de Educação", False),
    "SEFAZ": ("Secretaria de Estado de Fazenda", False),
    "SEGOV": ("Secretaria de Estado de Governo e Gestão Estratégica", False),
    "SEILOG": ("Secretaria de Estado de Infraestrutura e Logística", False),
    "SEJUSP": ("Secretaria de Estado de Justiça e Segurança Pública", False),
    "SEMADESC": ("Secretaria de Estado de Meio Ambiente, Desenvolvimento, Ciência, Tecnologia e Inovação", False),
    "SES": ("Secretaria de Estado de Saúde", False),
    "SETESC": ("Secretaria de Estado de Turismo, Esporte e Cultura", False),
    "UEMS": ("Universidade Estadual", False),
}

# Grafias que aparecem nas fontes (planilha da Rede, inventário, censo, SmartPass) -> sigla canônica.
# Já normalizadas por _chave() (sem acento, maiúscula, só letras e números).
GRAFIAS: dict[str, str] = {
    "CASACIVIL": "CASACIVIL", "CGEMS": "CGE", "PGEMS": "PGE", "PGEMSPROCURADORIA": "PGE",
    "SEDMS": "SED", "SEFAZMS": "SEFAZ", "SEGOVMS": "SEGOV", "SETDIG": "SEGOV",
    "SEJUSPCGP": "SEJUSP", "FERTELEDUCATIVAMS": "FERTEL", "SEINFRA": "SEILOG",
    "FUNDACAODECULTURA": "FCMS",
    # inventário enviado em conjunto pelo Corpo de Bombeiros e a SEJUSP: conta para o CBMMS (quem respondeu).
    "CBMMSSEJUSP": "CBMMS",
    "FUNDESPORT": "FUNDESPORTE", "SEJUSPCBMMS": "SEJUSP",
}

# Sistemas com login gov.br pelo Controlador da EDS. Fonte: manual do Control (07/2024), copiado no vault em
# 20-projeto/xvia-migracao-eds/modulos/control-sso/transicao-fornecedor.md. Pode estar desatualizado.
FONTE_LOGIN_EDS = "Controlador da EDS, manual de 07/2024"
LOGIN_EDS: dict[str, list[str]] = {
    "CBMMS": ["SIGEP"], "DETRAN": ["Meu Detran"], "ESCOLAGOV": ["PSEG"], "FUNDESPORT": ["SISDETE"],
    "IAGRO": ["e-Saniagro"], "IMASUL": ["SISGEO", "SIRIEMA"], "FUNTRAB": ["MS Qualifica"], "PGE": ["Sydle One"],
    "SAD": ["EDOC-Processos", "SGVT", "EMS"], "SEAD": ["Rede SUAS"], "SECOM": ["MSMidiaCad"],
    "SED": ["Nexus", "Papel Zero"], "SEFAZ": ["App MS Digital", "e-Fazenda", "SIAFIC", "SISPC", "Transfere MS"],
    "SEGOV": ["Acessibilidade", "EFE-Parcerias", "Responde MS", "SGC", "WifeedSonda", "Autoatendimento SETDIG"],
    "SEJUSP/CBMMS": ["TARS", "CRAF", "Diárias SSP", "Prevenir", "Prontidão", "SCI", "Seleção", "SIGEP", "Frotas", "SIGO"],
    "SES": ["Rede Cidadão"],
}


def login_eds() -> tuple[list[dict], list[str]]:
    """Uma linha por sistema. Órgão fora do cadastro entra com orgaoSigla None (aparece na aba, fora da matriz)."""
    linhas, avisos = [], []
    for orgao, sistemas in LOGIN_EDS.items():
        sigla = normalizar_orgao(orgao)
        if not sigla:
            avisos.append(f"login EDS: órgão {orgao!r} não está no cadastro (fica fora da matriz)")
        linhas += [{"orgao": orgao, "orgaoSigla": sigla, "sistema": s, "fonte": FONTE_LOGIN_EDS} for s in sistemas]
    return linhas, avisos

# Como a sigla aparece na tela, quando difere da chave.
ROTULOS = {"CASACIVIL": "Casa Civil", "MSGAS": "MSGÁS"}


def _chave(texto: str) -> str:
    t = unicodedata.normalize("NFD", str(texto)).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Z0-9]", "", t.upper())


def normalizar_orgao(texto) -> str | None:
    """Sigla canônica do órgão, ou None se não reconhece (vira aviso, não chute)."""
    if texto is None or not str(texto).strip():
        return None
    k = _chave(texto)
    if k in ORGAOS:
        return k
    return GRAFIAS.get(k)


def _sim(valor) -> bool | None:
    if valor is None or not str(valor).strip():
        return None
    v = _chave(valor)
    if v.startswith("SIM"):
        return True
    if v.startswith("NAO"):
        return False
    return None


def _texto(v):
    return str(v).strip() if v is not None and str(v).strip() else None


def ler_pontos_focais(rows: list[tuple]) -> tuple[list[dict], list[str]]:
    """Aba "Pontos Focais dados todos" -> uma linha por pessoa (titular/suplente) e avisos.

    Colunas (por posição, conferidas em 09/12/2026): Órgão, Órgão (nome), Nomeados, Nome Completo,
    Cargo/função, Unidade administrativa, Telefone/WhatsApp, Está no Grupo?, e-mail institucional, D.O.
    """
    pessoas, avisos = [], []
    for i, r in enumerate(rows[1:], start=2):
        r = tuple(r) + (None,) * (10 - len(r))
        if not any(c not in (None, "") for c in r[:10]):
            continue
        sigla = normalizar_orgao(r[0])
        if not sigla:
            avisos.append(f"linha {i}: órgão {r[0]!r} não está no cadastro")
            continue
        nome = _texto(r[3])
        if not nome:
            continue
        papel = "titular" if _chave(r[2] or "").startswith("TITULAR") else "suplente"
        # Só nome e e-mail institucional saem da planilha: o repositório do BI é público (decisão de 09/12/2026).
        pessoas.append({
            "orgaoSigla": sigla, "papel": papel, "nome": nome, "email": _texto(r[8]),
            "noGrupo": _sim(r[7]), "publicadoDO": _sim(r[9]),
        })
    return pessoas, avisos


def ler_tabela(rows: list[tuple], colunas: dict[str, str]) -> tuple[list[dict], list[str]]:
    """Planilha-modelo (presenças, PTD): acha o cabeçalho pelas palavras e devolve dicts.

    `colunas` = {campo: palavra do cabeçalho}. A coluna "Órgão" vira orgaoSigla normalizada.
    """
    cab_i = next((i for i, r in enumerate(rows) if r and any(_chave(c or "") == "ORGAO" for c in r)), None)
    if cab_i is None:
        return [], ["cabeçalho com a coluna Órgão não encontrado"]
    cab = [_chave(c or "") for c in rows[cab_i]]
    idx = {campo: next((j for j, c in enumerate(cab) if c.startswith(_chave(p))), None) for campo, p in colunas.items()}
    io = cab.index("ORGAO")
    saida, avisos = [], []
    for n, r in enumerate(rows[cab_i + 1:], start=cab_i + 2):
        if not r or r[io] in (None, ""):
            continue
        sigla = normalizar_orgao(r[io])
        if not sigla:
            avisos.append(f"linha {n}: órgão {r[io]!r} não está no cadastro")
            continue
        item = {"orgaoSigla": sigla}
        for campo, j in idx.items():
            v = r[j] if j is not None and j < len(r) else None
            item[campo] = v.isoformat()[:10] if hasattr(v, "isoformat") else _texto(v)
        saida.append(item)
    return saida, avisos


SITUACOES_PTD = {"NAOINICIOU": "nao_iniciou", "EMELABORACAO": "em_elaboracao", "PACTUADO": "pactuado"}


def montar_ptd(linhas: list[dict]) -> tuple[list[dict], list[str]]:
    saida, avisos = [], []
    for l in linhas:
        s = SITUACOES_PTD.get(_chave(l.get("situacao") or ""))
        if not s:
            avisos.append(f"PTD {l['orgaoSigla']}: situação {l.get('situacao')!r} não é uma das aceitas")
            continue
        saida.append({**l, "situacao": s})
    return saida, avisos


def montar_presencas(linhas: list[dict]) -> list[dict]:
    """Só quem foi (coluna "Foi?" = Sim). Presença conta o órgão, não a pessoa."""
    vistos = {(l["orgaoSigla"], l["evento"]): l for l in linhas if _sim(l.get("foi")) and l.get("evento")}
    return [{"orgaoSigla": s, "evento": e, "data": l.get("data")} for (s, e), l in sorted(vistos.items())]


def cadastro() -> list[dict]:
    """Os órgãos com as grafias aceitas (já como chave: sem acento, maiúsculas, só letras e números).

    O BI cruza inventário, censo e SmartPass com essas grafias: a regra mora só aqui."""
    return [{"sigla": s, "rotulo": ROTULOS.get(s, s), "nome": n, "empresaPublica": e,
             "grafias": sorted({s} | {g for g, alvo in GRAFIAS.items() if alvo == s})}
            for s, (n, e) in ORGAOS.items()]
