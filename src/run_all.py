"""
Tutto in un comando:

    python src/run_all.py

dati sintetici -> controlli -> foglio di calcolo con le formule -> prova di robustezza -> anno intero -> ponte con
gli altri strumenti -> conguaglio di dicembre -> rapporto.
Deterministico: stessi dati, stessi risultati.
"""
import time

import anno
import build_brief
import build_catalogo
import build_foglio
import build_rapporto
import build_web
import conguaglio
import controlli
import genera
import ponte
import report_html
import robustezza


def main() -> None:
    start = time.perf_counter()
    genera.main()
    o = controlli.run()
    o["anomalie"].to_csv(controlli.C.REPORT / "anomalie.csv", index=False, float_format="%.2f")
    an = anno.run()
    po = ponte.scrivi()
    f = build_foglio.build(o, an=an, po=po)
    print(f"foglio -> deliverables/foglio_controllo_cedolini.xlsx ({len(f.checks)} confronti con Python)")
    rob = robustezza.run()
    rob.to_csv(controlli.C.REPORT / "robustezza.csv", index=False)
    an["mesi"].to_csv(controlli.C.REPORT / "anno_mesi.csv", index=False)
    an["errori"].to_csv(controlli.C.REPORT / "anno_errori.csv", index=False, float_format="%.2f")
    print(f"anno -> report/anno_errori.csv ({int(an['mesi']['cedolini'].sum())} cedolini, "
          f"{len(an['errori'])} errori di configurazione)")
    po["categorie"].to_csv(controlli.C.REPORT / "ponte_categorie.csv", index=False, float_format="%.4f")
    print(f"ponte -> data/ponte/estratto_ptk.csv ({len(po['estratto'])} dipendenti nel formato del kit trasparenza)")
    kg = conguaglio.run(an)
    conguaglio.scrivi(kg["tabella"])
    print(f"conguaglio -> report/conguaglio.csv ({kg['riepilogo']['a_debito']} a debito, "
          f"{kg['riepilogo']['a_credito']} a credito)")
    fr = build_rapporto.write(o, rob, robustezza.errore_coerente(), an, po, kg)
    report_html.build()
    print("rapporto -> report/rapporto.md, report/index.html")
    build_brief.build(fr, kg["riepilogo"], build_brief.alta_per_cliente(o))
    print("brief -> deliverables/brief.html (il PDF: python tools/render_brief.py)")
    build_catalogo.write()
    print("catalogo -> docs/catalogo-controlli.md")
    build_web.write_inputs()
    print(f"strumento -> web/inputs.json; {build_web.write_vectors()} casi di prova per il JavaScript, "
          f"{build_web.write_anno()} mesi")
    print(f"fatto in {time.perf_counter() - start:.1f}s")


if __name__ == "__main__":
    main()
