"""
Il conguaglio IRPEF di fine anno, dicembre 2026, sui dipendenti dell'anno intero (anno.py).

Ogni mese la ritenuta è una stima: il reddito dell'anno è l'imponibile del mese per le mensilità (S09), detrazioni e
trattamento integrativo per un dodicesimo (S08), la tredicesima e la quattordicesima con gli scaglioni ragguagliati a
mese e senza detrazioni (F28). A dicembre il sostituto rifà il conto sull'anno vero (art. 23 c. 3 DPR 600/1973, nel
testo in vigore fino al 31 dicembre 2026, F29): imposta sull'imponibile di tutto l'anno, detrazioni, ulteriore
detrazione e trattamento integrativo rapportati ai giorni di lavoro, somma del cuneo sul reddito dell'anno, meno
quanto già trattenuto o erogato. È lo stesso calcolo di C21 alla cessazione (regole.conguaglio_cessazione), fatto
il 31 dicembre per tutti.

Per ogni dipendente: quanto si trattiene o si restituisce di IRPEF, quanto cuneo e trattamento integrativo si
erogano ancora o si recuperano, l'effetto sul netto di dicembre, le rate dei recuperi sopra 60 € (dieci per la somma
del cuneo, L. 207/2024 art. 1 c. 7, F44; otto per il trattamento integrativo, D.L. 3/2020 art. 1 c. 3, F45), se il
netto di dicembre basta (F43), e la causa che spiega la differenza.
"""
from dataclasses import dataclass
from datetime import date

import pandas as pd

import config as C
import genera
import regole as R

MESE = "2026-12"
ANNO_INIZIO, ANNO_FINE = date(2026, 1, 1), date(2026, 12, 31)
SOGLIA_RATE = 60.0                                   # sopra questa cifra il recupero si divide in rate (F44, F45)
RATE_CUNEO, RATE_TI = 10, 8


@dataclass(frozen=True)
class Causa:
    nome: str
    spiegazione: str


# In quest'ordine: la prima che vale per il dipendente è la sua.
CAUSE = [
    Causa("assunto nel 2026", "ogni mese stima il reddito su 14 mensilità intere: quello vero è più basso, e "
          "detrazioni e trattamento integrativo più alti"),
    Causa("passaggio di livello o part-time", "la stima del reddito dell'anno cambia a metà anno"),
    Causa("soglia del cuneo o del trattamento integrativo",
          "la stima mensile e il reddito vero cadono in fasce diverse"),
    Causa("reddito oltre 28.000 €", "tredicesima e quattordicesima trattenute al 23% degli scaglioni mensili, "
          "mentre l'anno le tassa al 33%"),
    Causa("straordinari", "un mese con straordinari proietta un reddito più alto su tutto l'anno"),
    Causa("arrotondamenti", "le stime dei mesi tornano con l'anno a meno di qualche euro"),
]
SECONDO_SCAGLIONE = C.SCAGLIONI_IRPEF[0][0]


def mensilita_aggiuntive(extra: pd.DataFrame, cedolini: pd.DataFrame) -> pd.DataFrame:
    """Contributi, imponibile, ritenuta e somma del cuneo di tredicesima e quattordicesima, come le calcola il
    software: contributi con l'aliquota del cliente (C03), ritenuta con gli scaglioni ragguagliati a mese e senza
    detrazioni (F28), somma del cuneo con la percentuale della stima del mese (S13)."""
    x = extra.copy()
    x["contributi_inps"] = [R.contributi_cliente(v, c) for v, c in zip(x["importo"], x["cliente"], strict=True)]
    x["imponibile_irpef"] = (x["importo"] - x["contributi_inps"]).round(2)
    x["irpef"] = [R.centesimi(R.imposta_lorda(i, 12)) for i in x["imponibile_irpef"]]
    mese = cedolini.set_index(["matricola", "mese"])["imponibile_irpef"]
    stima = [mese[(r.matricola, r.mese)] * genera.mensilita(r._asdict()) for r in x.itertuples()]
    x["bonus_cuneo"] = [R.centesimi(i * R.percentuale_cuneo(a)) if a <= C.CUNEO_SOMMA_SOGLIA else 0.0
                        for i, a in zip(x["imponibile_irpef"], stima, strict=True)]
    return x


def _causa(g: pd.DataFrame, giorni: int, imponibile: float, c: dict) -> str:
    if giorni < (ANNO_FINE - ANNO_INIZIO).days + 1:
        return CAUSE[0].nome
    if g["evento"].fillna("").astype(str).str.strip().ne("").any():
        return CAUSE[1].nome
    if c["bonus_cuneo"] or c["trattamento_integrativo"]:
        return CAUSE[2].nome
    if imponibile > SECONDO_SCAGLIONE:
        return CAUSE[3].nome
    if (g["straordinari"] > 0).any():
        return CAUSE[4].nome
    return CAUSE[5].nome


def rate(importo: float, n: int) -> tuple[int, float]:
    """Un recupero (importo negativo) sopra la soglia va in `n` rate uguali; sotto, in una."""
    if importo >= -SOGLIA_RATE:
        return (1 if importo < 0 else 0), R.centesimi(max(-importo, 0.0))
    return n, R.centesimi(-importo / n)


def calcola(cedolini: pd.DataFrame, extra: pd.DataFrame) -> pd.DataFrame:
    """Una riga per dipendente: l'anno, il conguaglio, le rate, la causa."""
    m = cedolini[cedolini["mese"].str.startswith("2026")]
    x = mensilita_aggiuntive(extra, cedolini)
    per = {k: v for k, v in x.groupby("matricola")}
    vuoto = x.iloc[0:0]
    rows = []
    for mat, g in m.groupby("matricola", sort=True):
        e = per.get(mat, vuoto)
        inizio = max(date.fromisoformat(g["data_assunzione"].iloc[0]), ANNO_INIZIO)
        giorni = (ANNO_FINE - inizio).days + 1
        imponibile = R.centesimi(g["imponibile_irpef"].sum() + e["imponibile_irpef"].sum())
        ritenute = R.centesimi(g["irpef"].sum() + e["irpef"].sum())
        cuneo = R.centesimi(g["bonus_cuneo"].sum() + e["bonus_cuneo"].sum())
        ti = R.centesimi(g["trattamento_integrativo"].sum())
        c = R.conguaglio_cessazione(imponibile, giorni, ritenute, cuneo, ti)
        dic = g[g["mese"] == MESE].iloc[0]
        effetto = R.centesimi(-c["irpef"] + c["bonus_cuneo"] + c["trattamento_integrativo"])
        rc, rata_c = rate(c["bonus_cuneo"], RATE_CUNEO)
        rt, rata_t = rate(c["trattamento_integrativo"], RATE_TI)
        # quello che resta in dicembre: il recupero rateizzato pesa per la prima rata, non per intero
        trattenuto = max(c["irpef"], 0.0) + rata_c + rata_t
        rows.append({
            "matricola": mat, "cliente": g["cliente"].iloc[0], "giorni": giorni,
            "imponibile_anno": imponibile, "imposta_netta": c["imposta_netta"], "ritenute_anno": ritenute,
            "cuneo_erogato": cuneo, "ti_erogato": ti,
            "irpef_conguaglio": c["irpef"], "cuneo_conguaglio": c["bonus_cuneo"],
            "ti_conguaglio": c["trattamento_integrativo"], "effetto_netto": effetto,
            "rate_cuneo": rc, "rata_cuneo": rata_c, "rate_ti": rt, "rata_ti": rata_t,
            "netto_dicembre": dic["netto"], "incapiente": trattenuto > dic["netto"],
            "causa": _causa(g, giorni, imponibile, c),
        })
    return pd.DataFrame(rows)


def riepilogo(t: pd.DataFrame) -> dict:
    deb, cre = t[t["effetto_netto"] < 0], t[t["effetto_netto"] > 0]
    cause = (t.groupby("causa")["effetto_netto"]
             .agg(dipendenti="size", a_debito=lambda s: int((s < 0).sum()), a_credito=lambda s: int((s > 0).sum()),
                  medio="mean", minimo="min", massimo="max")
             .reindex([c.nome for c in CAUSE]).dropna(subset=["dipendenti"]))
    clienti = t.groupby("cliente").agg(dipendenti=("matricola", "size"), irpef=("irpef_conguaglio", "sum"),
                                       cuneo=("cuneo_conguaglio", "sum"), ti=("ti_conguaglio", "sum"),
                                       effetto=("effetto_netto", "sum"))
    return {
        "dipendenti": len(t), "a_debito": len(deb), "a_credito": len(cre),
        "pari": int((t["effetto_netto"] == 0).sum()),
        "debito_totale": R.centesimi(-deb["effetto_netto"].sum()),
        "credito_totale": R.centesimi(cre["effetto_netto"].sum()),
        "debito_max": R.centesimi(-t["effetto_netto"].min()), "credito_max": R.centesimi(t["effetto_netto"].max()),
        "entro_10": int((t["effetto_netto"].abs() <= 10).sum()),
        "irpef_netta": R.centesimi(t["irpef_conguaglio"].sum()),
        "cuneo_recuperi": int((t["cuneo_conguaglio"] < 0).sum()),
        "cuneo_rateizzati": int((t["rate_cuneo"] > 1).sum()),
        "ti_recuperi": int((t["ti_conguaglio"] < 0).sum()), "ti_rateizzati": int((t["rate_ti"] > 1).sum()),
        "cuneo_erogazioni": int((t["cuneo_conguaglio"] > 0).sum()),
        "ti_erogazioni": int((t["ti_conguaglio"] > 0).sum()),
        "incapienti": int(t["incapiente"].sum()),
        "rapporto_max": float((-t["effetto_netto"] / t["netto_dicembre"]).max()),
        "cause": cause, "clienti": clienti,
    }


def scrivi(t: pd.DataFrame) -> None:
    C.REPORT.mkdir(exist_ok=True)
    t.to_csv(C.REPORT / "conguaglio.csv", index=False, float_format="%.2f")


def run(an: dict | None = None) -> dict:
    if an is None:
        import anno
        an = anno.run()
    t = calcola(an["cedolini"], an["extra"])
    return {"tabella": t, "riepilogo": riepilogo(t)}


if __name__ == "__main__":
    import anno
    pulito, extra = anno.genera_anno()
    tab = calcola(pulito, extra)
    pd.set_option("display.width", 220)
    print(tab.describe().T)
    s = riepilogo(tab)
    print({k: v for k, v in s.items() if k not in ("cause", "clienti")})
    print(s["cause"])
    print(s["clienti"])
