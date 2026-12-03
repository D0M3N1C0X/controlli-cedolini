"""Il brief di una pagina: il PDF viene dall'HTML attuale, sta in una pagina, si ricostruisce identico e porta gli
stessi numeri del rapporto."""
import hashlib
import re

import pandas as pd
import pytest

import anno
import build_brief
import build_rapporto as B
import config as C
import conguaglio
import robustezza

D = C.DELIVERABLES


@pytest.fixture(scope="module")
def pezzi(out):
    rob = pd.read_csv(C.REPORT / "robustezza.csv")
    f = B.fatti(out, rob, robustezza.errore_coerente())
    k = conguaglio.riepilogo(conguaglio.calcola(*anno.genera_anno()))
    return f, k, build_brief.alta_per_cliente(out)


def test_il_pdf_viene_dal_brief_attuale():
    registrato = (D / "brief.pdf.sha256").read_text().split()[0]
    assert registrato == hashlib.sha256((D / "brief.html").read_bytes()).hexdigest(), (
        "deliverables/brief.html è cambiato: lanciare python tools/render_brief.py")


def test_il_pdf_sta_in_una_pagina():
    assert len(re.findall(rb"/Type\s*/Page(?!s)", (D / "brief.pdf").read_bytes())) == 1


def test_il_brief_si_ricostruisce_identico(pezzi):
    prima = (D / "brief.html").read_text(encoding="utf-8")
    try:
        assert build_brief.build(*pezzi) == prima
    finally:
        (D / "brief.html").write_text(prima, encoding="utf-8")


def test_il_brief_porta_i_numeri_del_rapporto(pezzi):
    f, k, _ = pezzi
    page = (D / "brief.html").read_text(encoding="utf-8")
    md = (C.REPORT / "rapporto.md").read_text(encoding="utf-8")
    oltre = k["cause"].loc["reddito oltre 28.000 €"]
    for x in (B.euro(-f["f24_c"]), B.euro(f["arretrati_minimo"]), B.euro(f["nov_annuo"], 0),
              B.euro(-oltre.medio), B.euro(k["debito_max"])):
        assert x in page and x in md, x
