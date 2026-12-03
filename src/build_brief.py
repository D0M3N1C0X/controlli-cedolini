"""
Il brief di una pagina per il responsabile paghe e per il cliente: deliverables/brief.html, ogni numero dagli stessi
fatti del rapporto (build_rapporto.fatti) e dal conguaglio (conguaglio.riepilogo), così i due non possono dire cose
diverse.

Cinque decisioni e quello che i controlli non sanno dire. Fatto per l'A4; tools/render_brief.py scrive il PDF e si
rifiuta se supera una pagina.
"""
import html

import build_rapporto as B
import config as C
import conguaglio

OUT = C.DELIVERABLES / "brief.html"
SITE = "https://d0m3n1c0x.github.io/controlli-cedolini/"


def build(f: dict, k: dict, alta: dict) -> str:
    """`f` = build_rapporto.fatti, `k` = conguaglio.riepilogo, `alta` = segnalazioni ad alta priorità per cliente."""
    e = B.euro
    clienti = "\n".join(
        f"<tr><td>Cliente {c}</td><td>{int(n)}</td><td>{alta.get(c, 0)}</td></tr>" for c, n in f["per_cliente"].items())
    spieg = {c.nome: c.spiegazione for c in conguaglio.CAUSE}
    cause = "\n".join(
        f"<tr><td class=\"why\">{html.escape(n)}</td><td>{int(r.dipendenti)}</td><td class=\"n\">{e(r.medio)}</td>"
        f"<td class=\"n\">{e(r.minimo)}</td><td class=\"n\">{e(r.massimo)}</td></tr>" for n, r in k["cause"].iterrows()
        if n in spieg)
    oltre = k["cause"].loc["reddito oltre 28.000 €"]
    c = f["coerente"]

    page = f"""<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cedolini e conguaglio: il brief</title>
<style>
@page {{ size: A4; margin: 10mm 12mm; }}
:root {{ --ink:#1d1d1f; --soft:#424245; --muted:#6e6e73; --line:#d2d2d7; --wash:#f5f5f7; --accent:#0066cc;
  --flag:#c4000f; --flagwash:#fdeceb; }}
* {{ box-sizing: border-box; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ margin: 0 auto; max-width: 186mm; color: var(--ink); background: #fff;
  font: 9pt/1.34 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }}
header {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid var(--ink);
  padding-bottom: 2mm; margin-bottom: 3mm; }}
h1 {{ font-size: 16pt; margin: 0; letter-spacing: -.01em; }}
.meta {{ color: var(--muted); font-size: 8pt; text-align: right; }}
.kpis {{ display: grid; grid-template-columns: repeat(5, 1fr); gap: 2mm; margin-bottom: 2.4mm; }}
.kpi {{ background: var(--wash); border-radius: 2mm; padding: 2mm 2.5mm; }}
.kpi b {{ display: block; font-size: 13pt; letter-spacing: -.01em; }}
.kpi span {{ color: var(--soft); font-size: 7.6pt; }}
h2 {{ font-size: 10.5pt; margin: 2.6mm 0 1mm; display: flex; gap: 2mm; align-items: baseline; }}
h2 .no {{ background: var(--ink); color: #fff; border-radius: 50%; width: 5mm; height: 5mm; font-size: 8pt;
  display: inline-flex; align-items: center; justify-content: center; flex: none; }}
p {{ margin: 0 0 1.3mm; }}
.do {{ border-left: 3px solid var(--accent); padding-left: 2.5mm; }}
.flag {{ background: var(--flagwash); border-left: 3px solid var(--flag); padding: 1.6mm 2.5mm; border-radius: 0 2mm 2mm 0;
  margin-top: 2.4mm; }}
.cols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }}
table {{ border-collapse: collapse; width: 100%; font-size: 8.2pt; margin: .8mm 0 1.3mm; }}
th, td {{ padding: .5mm 1.2mm; border-bottom: 1px solid var(--line); text-align: right; }}
th:first-child, td:first-child {{ text-align: left; }}
td.n {{ white-space: nowrap; }}
td.why, th.why {{ text-align: left; }}
th {{ color: var(--muted); font-weight: 600; font-size: 7.4pt; }}
.cant {{ background: var(--wash); border-radius: 2mm; padding: 1.6mm 3mm; margin-top: 2.4mm; }}
.cant ul {{ margin: .6mm 0 0; padding-left: 4mm; }}
footer {{ margin-top: 3mm; padding-top: 1.6mm; border-top: 1px solid var(--line); color: var(--muted); font-size: 7.2pt; }}
a {{ color: var(--accent); text-decoration: none; }}
</style>
</head>
<body>
<main>
<header>
  <h1>Cedolini di settembre, conguaglio di dicembre</h1>
  <div class="meta">{f["clienti"]} clienti, quattro CCNL · {f["cedolini"]} cedolini<br>Ventitré controlli prima dell'invio</div>
</header>

<div class="kpis">
  <div class="kpi"><b>{f["segnalazioni"]}</b><span>segnalazioni, {f["alta"]} ad alta priorità, su {f["cedolini_segnalati"]} cedolini</span></div>
  <div class="kpi"><b>{f["sotto_minimo"]}</b><span>dipendenti sotto il minimo, {e(f["arretrati_minimo"])} al mese</span></div>
  <div class="kpi"><b>{e(-f["f24_c"])}</b><span>di ritenute mancanti nell'F24 del cliente C</span></div>
  <div class="kpi"><b>{e(f["nov_annuo"], 0)}</b><span>l'anno, la tranche del Terziario dopo gli assorbimenti</span></div>
  <div class="kpi"><b>{k["a_debito"]} / {k["a_credito"]}</b><span>dipendenti a debito / a credito al conguaglio</span></div>
</div>

<div class="cols">
<section>
<h2><span class="no">1</span>Correggere prima dell'invio</h2>
<table>
<thead><tr><th>Settembre</th><th>Segnalazioni</th><th>Alta priorità</th></tr></thead>
<tbody>
{clienti}
</tbody>
</table>
<p class="do"><b>Decidere:</b> nessun cedolino parte con una segnalazione ad alta priorità aperta; le medie si
chiudono o si motivano per iscritto, e il revisore firma.</p>
</section>
<section>
<h2><span class="no">2</span>Pagare i minimi, integrare l'F24</h2>
<p>{f["sotto_minimo"]} dipendenti hanno il tabellare fermo alla tranche precedente: mancano {e(f["arretrati_minimo"])}
al mese più gli arretrati. L'F24 del cliente C ha {e(-f["f24_c"])} di ritenute in meno dei cedolini.</p>
<p class="do"><b>Decidere:</b> differenze e arretrati nel cedolino di ottobre; la delega del cliente C integrata
prima della scadenza.</p>
<h2><span class="no">3</span>Dire ai clienti quanto costa novembre</h2>
<p>La tranche del Terziario vale {e(f["nov_aumento"])} al mese per {f["nov_dipendenti"]} dipendenti; il superminimo
assorbibile ne copre {e(f["nov_assorbito"])} in {f["nov_assorbimenti"]} casi. Restano {e(f["nov_annuo"], 0)} l'anno.</p>
<p class="do"><b>Decidere:</b> la tabella per cliente va prima del cedolino; l'assorbimento lo decide la lettera di
assunzione, non il software.</p>
</section>
</div>

<h2><span class="no">4</span>Avvisare a novembre chi pagherà a dicembre</h2>
<table>
<thead><tr><th class="why">Perché il conguaglio non è zero</th><th>Dipendenti</th><th>Effetto medio sul netto</th><th>Da</th><th>A</th></tr></thead>
<tbody>
{cause}
</tbody>
</table>
<p class="do"><b>Decidere:</b> i {int(oltre.dipendenti)} dipendenti oltre 28.000 € pagano in media {e(-oltre.medio)}
a dicembre perché tredicesima e quattordicesima sono trattenute al 23% e l'anno le tassa al 33%: si sa da gennaio, e
l'avviso parte a novembre. Recuperi di cuneo sopra 60 € in dieci rate, di trattamento integrativo in otto. Nessun
dipendente è incapiente: il debito più alto è il {B.pct(k["rapporto_max"])} del netto di dicembre.</p>

<h2><span class="no">5</span>Chiedere i documenti per l'anagrafica</h2>
<p>I controlli trovano tutte le {B.num(f["prove_sopra"], 0)} alterazioni casuali sopra il centesimo, ma un errore
coerente passa: il dipendente {c["matricola"]}, inquadrato un livello sotto e ricalcolato da capo, prende
{e(c["netto_giusto"] - c["netto_pagato"])} netti in meno al mese senza una segnalazione.</p>
<p class="do"><b>Decidere:</b> a ogni assunzione, livello e mansioni confrontati con la lettera; un cambio senza
evento è sempre una domanda al cliente (C10).</p>

<div class="flag"><b>Dal 1° gennaio 2027 cambiano i riferimenti.</b> L'art. 23 DPR 600/1973, che regola ritenute e
conguaglio, non è più in vigore e passa al testo unico versamenti e riscossione; l'ulteriore detrazione del cuneo è
abrogata dal nuovo testo unico delle imposte sui redditi. Gli articoli nuovi vanno letti prima delle buste di gennaio.</div>

<div class="cant"><b>Quello che i controlli non sanno dire</b>
<ul>
<li>Familiari a carico, oneri, altri redditi o un secondo sostituto: cambiano ritenute e conguaglio, e vanno chiesti al dipendente.</li>
<li>Operai e personale viaggiante: malattia e preavviso hanno altre regole; nei dati d'esempio ci sono solo impiegati.</li>
<li>IRPEF e prima fascia INPS 2027: le regole lette valgono fino a dicembre 2026.</li>
</ul></div>

<footer>Clienti e dipendenti inventati; le regole di CCNL, INPS e IRPEF sono reali, con fonte e data in docs/fonti.md.
Rapporto, foglio di calcolo, strumento nel browser, guida operativa e template:
<a href="{SITE}">{SITE.removeprefix("https://")}</a> · github.com/D0M3N1C0X/controlli-cedolini. Non è consulenza del
lavoro né fiscale.</footer>
</main>
</body>
</html>
"""
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(page, encoding="utf-8")
    return page


def alta_per_cliente(o: dict) -> dict:
    a = o["anomalie"]
    return a[a["priorita"] == "alta"].groupby("cliente").size().to_dict()


if __name__ == "__main__":
    import pandas as pd

    import anno
    import controlli
    import robustezza
    o = controlli.run()
    rob = pd.read_csv(C.REPORT / "robustezza.csv")
    k = conguaglio.riepilogo(conguaglio.calcola(*anno.genera_anno()))
    build(B.fatti(o, rob, robustezza.errore_coerente()), k, alta_per_cliente(o))
