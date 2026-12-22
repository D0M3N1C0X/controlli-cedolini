"""
The date on which the rules were last checked, and what the project is not, wherever a reader could take a result
for an opinion: the README, the browser tool in both languages, the published report. When the register is rechecked,
move fonti.ULTIMA_VERIFICA and these tests say which text is still on the old date.
"""
from datetime import date

import config as C
import fonti

D = date.fromisoformat(fonti.ULTIMA_VERIFICA)
EN = f"{D.day} {D:%B %Y}"
IT = f"{D.day} {fonti.MESI_NOMI[D.month - 1]} {D.year}"


def leggi(path) -> str:
    return " ".join((C.ROOT / path).read_text(encoding="utf-8").replace("\n> ", "\n").split())


def test_la_data_e_quella_del_registro() -> None:
    assert f"**{IT}**" in leggi("docs/fonti.md")
    assert max(s.letto for s in fonti.scadenze()) <= fonti.ULTIMA_VERIFICA


def test_ogni_pagina_pubblica_porta_data_e_avvertenza() -> None:
    avviso = f"dal 6 ottobre al {IT}. Non è una certificazione né un parere legale."
    for pagina in ("web/lingua.js", "web/index.html", "report/index.html"):
        assert avviso in leggi(pagina), pagina
    assert f"from 6 October to {EN}. Not a certification, and not legal advice." in leggi("web/lingua.js")
    assert f"between 6 October and {EN}. **Not a certification, and not legal advice.**" in leggi("README.md")
