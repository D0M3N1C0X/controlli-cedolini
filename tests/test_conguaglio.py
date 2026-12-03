"""Il conguaglio di fine anno: lo stesso conto di C21 fatto a dicembre per tutti, coerente con i mesi e con il
rapporto."""
import pandas as pd
import pytest

import anno
import config as C
import conguaglio as K
import regole as R


@pytest.fixture(scope="module")
def t():
    return K.calcola(*anno.genera_anno())


def test_un_dipendente_per_riga_e_anno_intero(t):
    pulito, _ = anno.genera_anno()
    assert len(t) == pulito["matricola"].nunique() == t["matricola"].nunique()
    assert t["giorni"].between(1, 365).all()
    assert (t.loc[t["causa"] != "assunto nel 2026", "giorni"] == 365).all()


def test_effetto_sul_netto_e_le_tre_voci(t):
    somma = -t["irpef_conguaglio"] + t["cuneo_conguaglio"] + t["ti_conguaglio"]
    assert (somma - t["effetto_netto"]).abs().max() < 0.011
    assert (t["imposta_netta"] - t["ritenute_anno"] - t["irpef_conguaglio"]).abs().max() < 0.011


def test_coincide_con_c21_per_un_dipendente(t):
    """Il conto di dicembre è conguaglio_cessazione con i progressivi dell'anno: rifatto a mano per una riga."""
    r = t.iloc[0]
    c = R.conguaglio_cessazione(r.imponibile_anno, int(r.giorni), r.ritenute_anno, r.cuneo_erogato, r.ti_erogato)
    assert c["irpef"] == pytest.approx(r.irpef_conguaglio, abs=0.005)
    assert c["bonus_cuneo"] == pytest.approx(r.cuneo_conguaglio, abs=0.005)


def test_mensilita_aggiuntive_senza_detrazioni():
    x = pd.DataFrame([{"mese": "2026-12", "matricola": "Z", "cliente": "A", "importo": 3000.0}])
    ced = pd.DataFrame([{"mese": "2026-12", "matricola": "Z", "imponibile_irpef": 2700.0}])
    m = K.mensilita_aggiuntive(x, ced).iloc[0]
    assert m["irpef"] == R.centesimi(R.imposta_lorda(m["imponibile_irpef"], 12))
    assert m["bonus_cuneo"] == 0.0                                # 2.700 × 14 è oltre 20.000 €


def test_rate_sopra_sessanta_euro():
    assert K.rate(-60.0, K.RATE_CUNEO) == (1, 60.0)
    assert K.rate(-61.0, K.RATE_CUNEO) == (10, 6.1)
    assert K.rate(-80.0, K.RATE_TI) == (8, 10.0)
    assert K.rate(25.0, K.RATE_TI) == (0, 0.0)


def test_le_cause_hanno_il_segno_atteso(t):
    oltre = t[t["causa"] == "reddito oltre 28.000 €"]
    assert len(oltre) and (oltre["effetto_netto"] < 0).all()
    assert (oltre["imponibile_anno"] > K.SECONDO_SCAGLIONE).all()
    assunti = t[t["causa"] == "assunto nel 2026"]
    assert len(assunti) and (assunti["effetto_netto"] > 0).all()
    assert (t.loc[t["causa"] == "arrotondamenti", "effetto_netto"].abs() < 5).all()


def test_nessuno_incapiente_e_rate_coerenti(t):
    s = K.riepilogo(t)
    assert s["incapienti"] == 0 and s["rapporto_max"] < 1
    assert s["a_debito"] + s["a_credito"] + s["pari"] == s["dipendenti"]
    assert (t.loc[t["rate_cuneo"] > 1, "cuneo_conguaglio"] < -K.SOGLIA_RATE).all()


def test_csv_e_rapporto(t):
    f = pd.read_csv(C.REPORT / "conguaglio.csv", dtype={"matricola": str})
    assert len(f) == len(t)
    assert (f["effetto_netto"] - t["effetto_netto"]).abs().max() < 0.01
    s = K.riepilogo(t)
    md = (C.REPORT / "rapporto.md").read_text(encoding="utf-8")
    assert "## 7. Il conguaglio di dicembre" in md
    assert f"**{s['a_debito']} a debito, {s['a_credito']} a credito, {s['pari']} pari.**" in md
