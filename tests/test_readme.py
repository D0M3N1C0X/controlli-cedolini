"""Le cifre citate nel README sono quelle che il modello produce."""

import pandas as pd

import build_rapporto as B
import config as C
import robustezza


def test_readme_aggiornato(out):
    f = B.fatti(out, pd.read_csv(C.REPORT / "robustezza.csv"), robustezza.errore_coerente())
    readme = (C.ROOT / "README.md").read_text(encoding="utf-8")
    eur = lambda x: f"€{x:,.2f}"
    attese = [
        f"**{f['segnalazioni']} flags on {f['cedolini']} payslips and {len(C.CLIENTI)} F24 payments**",
        f"{f['alta']} high priority", f"**{f['sotto_minimo']} employees below the minimum:**",
        eur(f["arretrati_minimo"]), eur(-f["f24_c"]), eur(f["nov_aumento"]), eur(f["nov_assorbito"]),
        f"**{eur(f['nov_da_pagare'])} a month**", f"{f['trovati']} found out of {f['inseriti']}",
        eur(f["coerente"]["netto_giusto"] - f["coerente"]["netto_pagato"]),
        f"On {f['prove']:,} random alterations",
    ]
    import statistica
    v = statistica.valutazione().set_index("metodo")
    s35, rg = v.loc["Statistico, z oltre 3,5"], v.loc[f"Regole (C01-C{len(__import__('controlli').CONTROLLI)})"]
    n = lambda r, k: int(r[k])          # una riga di DataFrame misto torna in float: 9.0
    attese.append(f"finds {n(s35, 'trovati')} wrong payslips out of {n(s35, 'errori')}, "
                  f"with {n(s35, 'falsi_allarmi')} false alarms; "
                  f"the rules find {n(rg, 'trovati')} of {n(rg, 'errori')}")
    import anno
    a = anno.run()
    e = a["errori"]
    regola, anagrafica = int((e["tipo"] == "regola").sum()), int((e["tipo"] == "anagrafica").sum())
    attese += [f"January-December 2026 ({int(a['mesi']['cedolini'].sum()):,} monthly",
               f"payslips and {len(a['extra'])} separate",
               f"the {regola} rule errors", f"Of the {anagrafica} master-data"]
    import ponte
    attese.append(f"same figures for all\n  {len(ponte.run()['indicatori'])} clients")
    assert a["segnalazioni"].empty
    assert not [a for a in attese if a not in readme]


def test_readme_conguaglio():
    import anno
    import conguaglio
    k = conguaglio.riepilogo(conguaglio.calcola(*anno.genera_anno()))
    oltre = k["cause"].loc["reddito oltre 28.000 €"]
    readme = (C.ROOT / "README.md").read_text(encoding="utf-8")
    for x in (f"all {k['dipendenti']} employees of the year:** {k['a_debito']} owe, {k['a_credito']} are owed",
              f"the {int(oltre.dipendenti)} earning over €28,000 owe €{-oltre.medio:,.2f} on average"):
        assert x in readme, x
