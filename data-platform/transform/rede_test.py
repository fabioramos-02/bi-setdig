from rede import login_eds, ler_pontos_focais, ler_tabela, montar_presencas, montar_ptd, normalizar_orgao


def test_grafias_das_fontes():
    assert normalizar_orgao("CGE MS") == "CGE"
    assert normalizar_orgao("CGE-MS") == "CGE"
    assert normalizar_orgao("PGE MS") == "PGE"
    assert normalizar_orgao("SEJUSP/CGP") == "SEJUSP"
    assert normalizar_orgao("FERTEL - Educativa MS") == "FERTEL"
    assert normalizar_orgao("MSGÁS") == "MSGAS"
    assert normalizar_orgao("Casa Civil") == "CASACIVIL"
    assert normalizar_orgao("setdig") == "SEGOV"
    assert normalizar_orgao("DETRAN") == "DETRAN"


def test_orgao_desconhecido_nao_chuta():
    assert normalizar_orgao("TCE-MS") is None
    assert normalizar_orgao("") is None


def test_pontos_focais():
    rows = [
        ("Órgão", "Órgão", "Nomeados", "Nome Completo", "Cargo", "Unidade", "Tel", "Grupo", "e-mail", "D.O"),
        ("SEFAZ MS", "Fazenda", "Titular:", "Ana", "Gerente", "SGI", "67", "sim", "a@ms", "Sim "),
        ("SEFAZ MS", "Fazenda", "Suplente", "Beto", None, None, None, None, None, "Não"),
        ("XYZ", "?", "Titular", "Caio", None, None, None, None, None, None),
        (None,) * 10,
    ]
    pessoas, avisos = ler_pontos_focais(rows)
    assert [(p["orgaoSigla"], p["papel"], p["publicadoDO"]) for p in pessoas] == [
        ("SEFAZ", "titular", True), ("SEFAZ", "suplente", False)]
    assert pessoas[0]["noGrupo"] is True
    assert set(pessoas[0]) == {"orgaoSigla", "papel", "nome", "email", "noGrupo", "publicadoDO"}
    assert len(avisos) == 1 and "XYZ" in avisos[0]


def test_presencas_contam_orgao_uma_vez():
    rows = [("Leia-me",), ("Evento", "Data", "Órgão", "Foi?"),
            ("II Encontro", "26/11/2026", "SED MS", "Sim"), ("II Encontro", "26/11/2026", "SED", "sim"),
            ("II Encontro", "26/11/2026", "SES", "Não")]
    linhas, avisos = ler_tabela(rows, {"evento": "Evento", "data": "Data", "foi": "Foi"})
    assert not avisos
    assert montar_presencas(linhas) == [{"orgaoSigla": "SED", "evento": "II Encontro", "data": "26/11/2026"}]


def test_ptd_situacao_aceita():
    linhas = [{"orgaoSigla": "SES", "situacao": "Em elaboração"}, {"orgaoSigla": "SED", "situacao": "talvez"}]
    ok, avisos = montar_ptd(linhas)
    assert ok == [{"orgaoSigla": "SES", "situacao": "em_elaboracao"}]
    assert len(avisos) == 1


def test_login_eds_normaliza_e_avisa():
    linhas, avisos = login_eds()
    assert {"orgao": "SEJUSP/CBMMS", "orgaoSigla": "SEJUSP"}.items() <= next(l for l in linhas if l["orgao"] == "SEJUSP/CBMMS").items()
    assert next(l for l in linhas if l["orgao"] == "FUNDESPORT")["orgaoSigla"] == "FUNDESPORTE"
    assert len(avisos) == 1 and "SECOM" in avisos[0]
