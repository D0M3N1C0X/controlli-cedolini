"""
Scrive deliverables/foglio_controllo_cedolini.xlsx: i controlli come formule, per chi non usa
Python. Si apre in Excel, in LibreOffice e in Google Sheets (File > Importa): si incollano i
cedolini del mese nei fogli Mese e Mese precedente e gli esiti si aggiornano da soli.

Convenzioni: testo blu = dato da incollare o parametro, nero = formula, verde = collegamento a un
altro foglio, giallo = parametro che cambia i risultati. Nessuna formula a matrice dinamica.
Il foglio Riconciliazione confronta ogni formula con il risultato di Python.
"""
import math
import string
from datetime import date, datetime
from pathlib import Path

from openpyxl import Workbook
from openpyxl.cell.cell import Cell
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter as col
from openpyxl.worksheet.hyperlink import Hyperlink

import codice_fiscale
import config as C
import controlli
import regole as R
from deterministic import normalise

OUTPUT = C.DELIVERABLES / "foglio_controllo_cedolini.xlsx"
# Colonne di dati aggiunte dopo l'ultima (BP), per non spostare le formule che ci sono: lettera, colonna, tipo
NUOVE = [("BQ", "malattia_dal", "data"), ("BR", "malattia_al", "data"), ("BS", "malattia_evento_n", "intero"),
         ("BT", "malattia_esente", "sì/no"), ("BU", "malattia_inps", "euro"), ("BV", "malattia_carenza", "euro"),
         ("BW", "maternita_dal", "data"), ("BX", "maternita_al", "data"), ("BY", "maternita_inps", "euro"),
         ("BZ", "permessi_maturati", "ore"), ("CA", "permessi_goduti", "ore"), ("CB", "permessi_residuo", "ore"),
         ("CC", "fondo_tfr_prec", "euro"), ("CD", "tfr_quote_anno", "euro"), ("CE", "imponibile_anno", "euro"),
         ("CF", "tfr_liquidato", "euro"),
         # IRPEF (C20-C21): somme del cuneo e trattamento integrativo in ogni cedolino; dati del conguaglio all'uscita
         ("CY", "bonus_cuneo", "euro"), ("CZ", "trattamento_integrativo", "euro"),
         ("DA", "imponibile_fiscale_anno", "euro"), ("DB", "giorni_lavoro_anno", "intero"),
         ("DC", "ritenute_anno_prec", "euro"), ("DD", "cuneo_anno_prec", "euro"), ("DE", "ti_anno_prec", "euro"),
         # v2.2: il mese con un'assenza, retribuzione tolta e integrazione del datore di lavoro (C22)
         ("DS", "assenza_trattenuta", "euro"), ("DT", "integrazione_datore", "euro"),
         # l'indennità sostitutiva del preavviso (C23), con il segno: + pagata dal datore, - trattenuta al dipendente
         ("ED", "indennita_preavviso", "euro")]
# Le regole per CCNL nel foglio CCNL: nome della colonna in config.CCNL, intestazione, formato
REGOLE = [("mensilita", "Mensilità", "0"), ("scatti_max", "Scatti massimi", "0"),
          ("scatti_anni", "Anni per scatto", "0"), ("quattordicesima_senza_scatti", "14ª senza scatti (1 = sì)", "0"),
          ("giorni_mese_intero", "Giorni che fanno un mese intero", "0"),
          ("somma_frazioni", "Frazioni di mese sommate (1 = sì)", "0"),
          ("divisore_giornaliero", "Divisore della quota giornaliera", "0"),
          ("ferie_0", "Ferie annue, giorni", "0"), ("ferie_10", "Ferie da 10 anni", "0"),
          ("ferie_18", "Ferie da 18 anni", "0"), ("rol_15", "Riduzione d'orario fino a 15 dipendenti, ore", "0"),
          ("rol_oltre", "Riduzione d'orario oltre 15, ore", "0"), ("ex_festivita", "Ex festività, ore", "0"),
          ("rol_data", "Assunti dopo: riduzione al 50% dopo 2 anni, al 100% dopo 4", "DD/MM/YYYY"),
          ("malattia_inps", "Indennità INPS di malattia (1 = sì)", "0"), ("p1", "INPS dal 4° al 20° giorno", "0.00%"),
          ("p2", "INPS dal 21° al 180° giorno", "0.00%"), ("carenza", "Regola della carenza", None),
          ("integrazione", "Integrazione della malattia: su", None), ("q1", "Garantito dal 4° al 20°", "0%"),
          ("q2", "Garantito dal 21°", "0%"), ("maternita_netto", "Maternità integrata al 100% del netto (1 = sì)", "0"),
          ("prossima_tranche", "Prossima tranche", "DD/MM/YYYY")]


def regole_ccnl(k: str) -> dict:
    """I valori di REGOLE per un CCNL, come li scrive il foglio."""
    g = C.CCNL[k]
    f0 = dict(g["ferie"])[0]
    f10 = max((v for a, v in g["ferie"] if a <= 10), default=f0)
    f18 = max((v for a, v in g["ferie"] if a <= 18), default=f0)
    integ = g["integrazione"] or {"base": "", "quote": (0, 0)}
    return {"mensilita": g["mensilita"], "scatti_max": g["scatti_max"], "scatti_anni": g["scatti_anni"],
            "quattordicesima_senza_scatti": int(g["quattordicesima_senza_scatti"]),
            "giorni_mese_intero": g["giorni_mese_intero"], "somma_frazioni": int(g["somma_frazioni"]),
            "divisore_giornaliero": g["divisore_giornaliero"], "ferie_0": f0, "ferie_10": f10, "ferie_18": f18,
            "rol_15": g["rol"]["fino_a_15"], "rol_oltre": g["rol"]["oltre_15"], "ex_festivita": g["ex_festivita"],
            "rol_data": date.fromisoformat(g["rol_nuovi_assunti"]) if g["rol_nuovi_assunti"] else None,
            "malattia_inps": int(g["malattia_inps"]), "p1": g["malattia_fasce"][0][1],
            "p2": g["malattia_fasce"][1][1], "carenza": g["carenza"], "integrazione": integ["base"],
            "q1": integ["quote"][0], "q2": integ["quote"][1], "maternita_netto": int(g["maternita_netto"]),
            "prossima_tranche": g["prossima_tranche"]}
RIGHE = 250          # righe con le formule già pronte nei fogli Mese, Mese precedente e Novembre 2026
REPO = "https://github.com/D0M3N1C0X/controlli-cedolini"

FONT = "Arial"
BLUE, GREEN, INK, MUTED, WHITE = "0000FF", "008000", "1B2430", "5F6B7A", "FFFFFF"
HEADER_FILL = PatternFill("solid", fgColor="1F3A5F")
YELLOW = PatternFill("solid", fgColor="FFFF00")
RED_FILL = PatternFill("solid", fgColor="F5C6C2")
GREEN_FILL = PatternFill("solid", fgColor="D5ECDC")
EUR = '"€"#,##0.00;-"€"#,##0.00;"-"'
NUM2, NUM4, PCT = "#,##0.00", "0.0000", "0.00%"


def font(color=INK, bold=False, italic=False, size=10) -> Font:
    return Font(name=FONT, color=color, bold=bold, italic=italic, size=size)


def put(ws, ref, value, *, color=INK, bold=False, italic=False, size=10, fmt=None, fill=None, wrap=False) -> Cell:
    cell = ws[ref]
    cell.value = value
    cell.font = font(color, bold, italic, size)
    if fmt:
        cell.number_format = fmt
    if fill:
        cell.fill = fill
    if wrap:
        cell.alignment = Alignment(wrap_text=True, vertical="top")
    return cell


def header(ws, row, labels, start=1, height=32) -> None:
    for i, label in enumerate(labels):
        c = ws.cell(row=row, column=start + i, value=label)
        c.font = font(WHITE, bold=True)
        c.fill = HEADER_FILL
        c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[row].height = height


def title(ws, text, subtitle=None) -> None:
    put(ws, "A1", text, bold=True, size=14)
    if subtitle:
        put(ws, "A2", subtitle, color=MUTED, italic=True)


def widths(ws, spec) -> None:
    for k, v in spec.items():
        ws.column_dimensions[k].width = v


def plain(x) -> object:
    if hasattr(x, "item"):
        x = x.item()
    if isinstance(x, float) and math.isnan(x):
        return None
    return x


def esito_rule(ws, ref) -> None:
    ws.conditional_formatting.add(ref, CellIsRule(operator="equal", formula=['"ERRORE"'], fill=RED_FILL))
    ws.conditional_formatting.add(ref, CellIsRule(operator="equal", formula=['"OK"'], fill=GREEN_FILL))


class Foglio:
    def __init__(self, o: dict, an: dict | None = None, po: dict | None = None):
        self.o = o
        self.an, self.po = an, po
        self.wb = Workbook()
        self.R = {}
        self.checks = []

    def check(self, area, item, value, ref) -> None:
        self.checks.append((area, item, plain(value), ref))

    def build(self, path: Path) -> None:
        names = ["Leggimi", "Riepilogo", "Mese", "Mese precedente", "F24", "Novembre 2026", "Anno", "Ponte",
                 "Scadenze", "CCNL", "Parametri", "Codice fiscale", "Riconciliazione"]
        self.wb.active.title = names[0]
        for n in names[1:]:
            self.wb.create_sheet(n)
        self.parametri(self.wb["Parametri"])
        self.ccnl(self.wb["CCNL"])
        self.tabelle_cf(self.wb["Codice fiscale"])
        self.agosto(self.wb["Mese precedente"])
        self.settembre(self.wb["Mese"])
        self.f24(self.wb["F24"])
        self.novembre(self.wb["Novembre 2026"])
        self.anno(self.wb["Anno"])
        self.ponte(self.wb["Ponte"])
        self.scadenze(self.wb["Scadenze"])
        self.riepilogo(self.wb["Riepilogo"])
        self.riconciliazione(self.wb["Riconciliazione"])
        self.leggimi(self.wb["Leggimi"], names)
        for ws in self.wb.worksheets:
            ws.sheet_view.showGridLines = False
            ws.page_setup.orientation = "landscape"
            ws.page_setup.fitToWidth = 1
            ws.page_setup.fitToHeight = 0
            ws.sheet_properties.pageSetUpPr.fitToPage = True
        self.wb.calculation.fullCalcOnLoad = True
        self.wb.properties.creator = "Domenico Perroni"
        self.wb.properties.title = "Controlli cedolini"
        self.wb.properties.created = self.wb.properties.modified = datetime(2026, 1, 1)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.wb.save(path)
        normalise(path)

    # ---- Inputs -------------------------------------------------------------------------------
    def parametri(self, ws) -> None:
        title(ws, "Parametri", "Le regole dei controlli. I valori gialli cambiano gli esiti: vanno presi dal cliente.")
        widths(ws, {"A": 3, "B": 44, "C": 14, "D": 90})
        rows = [
            ("mese", "Mese controllato (primo giorno)", date.fromisoformat(C.MESE + "-01"), "DD/MM/YYYY", None,
             "Il mese dei cedolini incollati nel foglio Mese: conta per gli scatti."),
            ("aliquota", "Contributo IVS a carico del dipendente", C.ALIQUOTA_DIPENDENTE, "0.00%", None,
             "9,19%: Fondo pensioni lavoratori dipendenti. CIGS e FIS si aggiungono per posizione, nella tabella Clienti."),
            ("cigs", "CIGS a carico del dipendente", C.CIGS_DIPENDENTE, "0.00%", None,
             "0,30% su 0,90%, se nel semestre la media supera la soglia sotto (INPS, circ. 76/2022)."),
            ("cigs_soglia", "CIGS: media dei dipendenti oltre cui si paga", C.CIGS_SOGLIA, "0", None, "D.lgs. 148/2015, art. 20, c. 3-bis."),
            ("fis5", "FIS fino a 5 dipendenti di media", C.FIS_ALIQUOTA["fino_a_5"], "0.00%", None, "INPS, circ. 76/2022."),
            ("fis_oltre", "FIS oltre 5 dipendenti di media", C.FIS_ALIQUOTA["oltre_5"], "0.00%", None, "INPS, circ. 76/2022."),
            ("fis_soglia", "FIS: soglia della media", C.FIS_SOGLIA, "0", None, ""),
            ("fis_quota", "FIS: il dipendente paga una parte su", C.FIS_QUOTA_DIPENDENTE, "0", None,
             "Due terzi al datore di lavoro, un terzo al lavoratore."),
            ("aggiuntiva", "Aliquota aggiuntiva sopra la prima fascia", C.ALIQUOTA_AGGIUNTIVA, "0.00%", None,
             "D.L. 384/1992, art. 3-ter: a carico del lavoratore."),
            ("prima_fascia", "Prima fascia pensionabile mensilizzata, euro", C.PRIMA_FASCIA_MENSILE, NUM2, YELLOW,
             "4.685,00 € nel 2026 (INPS, circ. 6/2026): si aggiorna ogni anno."),
            ("divisore_tfr", "Divisore TFR", C.DIVISORE_TFR, "0.0", None, "Art. 2120 c.c.: quota annua = retribuzione annua / 13,5."),
            ("soglia", "Variazione del netto da spiegare", C.SOGLIA_VARIAZIONE, PCT, YELLOW,
             "Oltre questa soglia sul mese prima, senza un evento, il cedolino va guardato."),
            ("tolleranza", "Tolleranza, euro", C.TOLLERANZA, "0.00", None, "Un centesimo di arrotondamento."),
            ("tolleranza_ferie", "Tolleranza, giorni di ferie", C.TOLLERANZA_FERIE, "0.00", None, ""),
            ("divisore_rmgg", "Divisore della retribuzione media giornaliera INPS", C.DIVISORE_RMGG, "0", None,
             "Impiegati: retribuzione del mese prima × mensilità / 12 / 30 (INPS, circ. 94/2009)."),
            ("carenza", "Giorni di carenza", C.MALATTIA_CARENZA, "0", None, "Non indennizzati dall'INPS."),
            ("f1", "Malattia: ultimo giorno al primo tasso", C.MALATTIA_FASCE[0][0], "0", None, ""),
            ("f2", "Malattia: ultimo giorno indennizzato", C.MALATTIA_FASCE[1][0], "0", None, ""),
            ("maternita", "Maternità: tasso INPS", C.MATERNITA_PERCENTUALE, "0%", None, "D.lgs. 151/2001, art. 22."),
            ("car_m_dur", "Carenza Metalmeccanico: eventi fino a giorni", C.CARENZA_METALMECCANICO["durata_max"], "0",
             None, "Dal 4° evento dell'anno di non più di 5 giorni, i primi 3 giorni al 66% e poi al 50%."),
            ("car_m_dal", "Carenza Metalmeccanico: dall'evento", C.CARENZA_METALMECCANICO["dal_evento"], "0", None, ""),
            ("car_m_q1", "Carenza Metalmeccanico: quota del 4° evento", C.CARENZA_METALMECCANICO["quote"][0], "0%",
             None, ""),
            ("car_m_q2", "Carenza Metalmeccanico: quota dal 5° evento", C.CARENZA_METALMECCANICO["quote"][1], "0%",
             None, ""),
            ("car_t_dur", "Carenza Turismo: pagata se la malattia supera giorni", C.CARENZA_TURISMO_DURATA, "0", None,
             "CCNL Fipe, art. 190."),
            ("rol_soglia", "Riduzione d'orario: soglia dei dipendenti", C.ROL_SOGLIA, "0", None, ""),
            ("tolleranza_ore", "Tolleranza, ore di permesso", C.TOLLERANZA_ORE, "0.00", None, ""),
            ("tfr_fisso", "TFR: tasso fisso annuo, %", C.TFR_TASSO_FISSO, "0.0", None, "Art. 2120 c.c."),
            ("tfr_quota", "TFR: quota dell'aumento dell'indice FOI", C.TFR_QUOTA_INFLAZIONE, "0%", None, "Art. 2120 c.c."),
            ("foi_dic", "Indice FOI di dicembre 2025 (base 2015)", C.FOI_DICEMBRE, "0.0", None, "ISTAT, dati definitivi."),
            ("foi_racc", "Coefficiente di raccordo base 2025 / base 2015", C.FOI_RACCORDO, "0.000", None, "ISTAT."),
            ("imposta_tfr", "Imposta sostitutiva sulla rivalutazione del TFR", C.IMPOSTA_SOSTITUTIVA_TFR, "0%", None,
             "17%: D.lgs. 33/2025 (testo unico versamenti e riscossione), già art. 11 D.lgs. 47/2000."),
            ("contributo_tfr", "Contributo tolto dalle quote di TFR", C.CONTRIBUTO_TFR, "0.00%", None,
             "0,50% dell'imponibile previdenziale (L. 297/1982, art. 3)."),
            ("irp_s1", "IRPEF: fine del primo scaglione, euro l'anno", C.SCAGLIONI_IRPEF[0][0], NUM2, None,
             "Art. 11 TUIR, sostituito dalla L. 207/2024, art. 1 c. 2."),
            ("irp_a1", "IRPEF: aliquota del primo scaglione", C.SCAGLIONI_IRPEF[0][1], "0%", None, ""),
            ("irp_s2", "IRPEF: fine del secondo scaglione, euro l'anno", C.SCAGLIONI_IRPEF[1][0], NUM2, None, ""),
            ("irp_a2", "IRPEF: aliquota del secondo scaglione", C.SCAGLIONI_IRPEF[1][1], "0%", YELLOW,
             "33% dal 2026: L. 199/2025, art. 1 c. 3 (era 35%)."),
            ("irp_a3", "IRPEF: aliquota oltre il secondo scaglione", C.SCAGLIONI_IRPEF[2][1], "0%", None, ""),
            ("det_base", "Detrazione lavoro dipendente fino alla prima soglia", C.DETRAZIONE_LAVORO["base"], NUM2, None,
             "Art. 13 c. 1 TUIR, testo in vigore nel 2026."),
            ("det_min", "Detrazione minima effettiva (fino alla prima soglia)", C.DETRAZIONE_LAVORO["minimo"], NUM2, None,
             "690 €: 1.380 € per i contratti a termine, non presenti nei dati di esempio."),
            ("det_f2", "Detrazione: importo fisso della seconda e terza fascia", C.DETRAZIONE_LAVORO["fascia2"], NUM2, None, ""),
            ("det_f2x", "Detrazione: parte variabile della seconda fascia", C.DETRAZIONE_LAVORO["fascia2_extra"], NUM2, None, ""),
            ("det_s1", "Detrazione: prima soglia di reddito", C.DETRAZIONE_LAVORO["soglie"][0], NUM2, None, ""),
            ("det_s2", "Detrazione: seconda soglia di reddito", C.DETRAZIONE_LAVORO["soglie"][1], NUM2, None, ""),
            ("det_s3", "Detrazione: terza soglia di reddito", C.DETRAZIONE_LAVORO["soglie"][2], NUM2, None, ""),
            ("det_65", "Detrazione: maggiorazione", C.DETRAZIONE_LAVORO["bonus_65"], NUM2, None, "Art. 13 c. 1.1 TUIR."),
            ("det_65a", "Maggiorazione: reddito oltre", C.DETRAZIONE_LAVORO["bonus_65_soglie"][0], NUM2, None, ""),
            ("det_65b", "Maggiorazione: reddito fino a", C.DETRAZIONE_LAVORO["bonus_65_soglie"][1], NUM2, None, ""),
            ("dec", "Decimali dei rapporti delle detrazioni", C.DECIMALI_RAPPORTO, "0", None, "Art. 13 c. 6 TUIR."),
            ("cu_soglia", "Cuneo: somma fino a questo reddito", C.CUNEO_SOMMA_SOGLIA, NUM2, None,
             "L. 207/2024, art. 1 c. 4-5: somma che non concorre al reddito."),
            ("cu_f1", "Cuneo: prima fascia di reddito", C.CUNEO_SOMMA_FASCE[0][0], NUM2, None, ""),
            ("cu_p1", "Cuneo: percentuale della prima fascia", C.CUNEO_SOMMA_FASCE[0][1], "0.0%", None, ""),
            ("cu_f2", "Cuneo: seconda fascia di reddito", C.CUNEO_SOMMA_FASCE[1][0], NUM2, None, ""),
            ("cu_p2", "Cuneo: percentuale della seconda fascia", C.CUNEO_SOMMA_FASCE[1][1], "0.0%", None, ""),
            ("cu_p3", "Cuneo: percentuale oltre la seconda fascia", C.CUNEO_SOMMA_FASCE[2][1], "0.0%", None, ""),
            ("cd_imp", "Cuneo: ulteriore detrazione annua", C.CUNEO_DETRAZIONE["importo"], NUM2, None,
             "L. 207/2024, art. 1 c. 6."),
            ("cd_s1", "Ulteriore detrazione: reddito oltre", C.CUNEO_DETRAZIONE["soglie"][0], NUM2, None, ""),
            ("cd_s2", "Ulteriore detrazione: piena fino a", C.CUNEO_DETRAZIONE["soglie"][1], NUM2, None, ""),
            ("cd_s3", "Ulteriore detrazione: a scalare fino a", C.CUNEO_DETRAZIONE["soglie"][2], NUM2, None, ""),
            ("ti_imp", "Trattamento integrativo annuo", C.TRATTAMENTO_INTEGRATIVO["importo"], NUM2, None,
             "D.L. 3/2020, art. 1, rapportato al periodo di lavoro."),
            ("ti_s1", "Trattamento integrativo: reddito fino a", C.TRATTAMENTO_INTEGRATIVO["soglia"], NUM2, None, ""),
            ("ti_s2", "Trattamento integrativo: con incapienza, fino a", C.TRATTAMENTO_INTEGRATIVO["soglia_alta"], NUM2, None, ""),
            ("ti_rid", "Capienza: detrazione diminuita di", C.TRATTAMENTO_INTEGRATIVO["riduzione_capienza"], NUM2, None,
             "L. 207/2024, art. 1 c. 3."),
            ("giorni_anno", "Giorni dell'anno per il conguaglio", C.GIORNI_ANNO, "0", None,
             "Detrazioni rapportate ai giorni di lavoro."),
        ]
        header(ws, 4, ["", "Parametro", "Valore", "Fonte e note"], height=20)
        for r, (key, label, value, fmt, fill, note) in enumerate(rows, start=5):
            put(ws, f"B{r}", label)
            put(ws, f"C{r}", value, color=BLUE, fmt=fmt, fill=fill)
            put(ws, f"D{r}", note, color=MUTED, italic=True)
            self.R[key] = f"Parametri!$C${r}"
        # Le posizioni INPS dei clienti: la media del semestre decide CIGS e FIS, i dipendenti la riduzione d'orario
        r = 7 + len(rows)
        put(ws, f"B{r - 1}", "Clienti", bold=True, size=11)
        header(ws, r, ["", "Cliente", "Media dipendenti nel semestre", "Dipendenti", "Aliquota a carico del dipendente",
                       "CCNL", "Versa il FIS"], height=32)
        widths(ws, {"E": 16, "F": 18, "G": 12})
        R_ = self.R
        for k, (cli, info) in enumerate(C.CLIENTI.items(), start=r + 1):
            put(ws, f"B{k}", cli, color=BLUE)
            put(ws, f"C{k}", info["media_semestre"], color=BLUE, fill=YELLOW, fmt="0.0")
            put(ws, f"D{k}", info["dipendenti"], color=BLUE)
            put(ws, f"F{k}", info["ccnl"], color=BLUE, fill=YELLOW)
            put(ws, f"G{k}", "sì" if info.get("fis", True) else "no", color=BLUE)
            put(ws, f"E{k}", (f"={R_['aliquota']}+IF(C{k}>{R_['cigs_soglia']},{R_['cigs']},0)"
                              f"+IF(G{k}=\"no\",0,IF(C{k}<={R_['fis_soglia']},{R_['fis5']},{R_['fis_oltre']}))"
                              f"/{R_['fis_quota']}"), fmt="0.0000%")
            self.check("Parametri", f"Aliquota del cliente {cli}", R.aliquota_cliente(cli), f"Parametri!E{k}")
        last_cli = r + len(C.CLIENTI) + 10          # righe libere per altri clienti
        self.R.update({"cli": f"Parametri!$B${r + 1}:$B${last_cli}", "cli_dip": f"Parametri!$D${r + 1}:$D${last_cli}",
                       "cli_aliq": f"Parametri!$E${r + 1}:$E${last_cli}",
                       "cli_ccnl": f"Parametri!$F${r + 1}:$F${last_cli}"})
        # Indici FOI per la rivalutazione del TFR
        r = last_cli + 3
        put(ws, f"B{r - 1}", "Indice FOI 2026 (base 2025), per la rivalutazione del TFR", bold=True, size=11)
        header(ws, r, ["", "Mese", "Indice FOI"], height=20)
        for k, (mese, foi) in enumerate(C.FOI_MESI.items(), start=r + 1):
            put(ws, f"B{k}", date.fromisoformat(mese + "-01"), color=BLUE, fmt="MM/YYYY")
            put(ws, f"C{k}", foi, color=BLUE, fmt="0.0")
        last_foi = r + 12
        self.R.update({"foi_mese": f"Parametri!$B${r + 1}:$B${last_foi}", "foi_val": f"Parametri!$C${r + 1}:$C${last_foi}"})
        # Integrazione dei primi 3 giorni per evento dell'anno
        r = last_foi + 3
        put(ws, f"B{r - 1}", "Carenza: quota pagata per numero dell'evento nell'anno", bold=True, size=11)
        header(ws, r, ["", "Evento", "Quota"], height=20)
        for k, q in enumerate(C.CARENZA_PERCENTUALI, start=r + 1):
            put(ws, f"B{k}", k - r, color=BLUE)
            put(ws, f"C{k}", q, color=BLUE, fmt="0%")
        self.R["carenza_pct"] = f"Parametri!$C${r + 1}:$C${r + len(C.CARENZA_PERCENTUALI)}"

    def ccnl(self, ws) -> None:
        title(ws, "CCNL: minimi, scatti, preavviso e regole dei quattro contratti",
              "Ogni cliente ha il suo CCNL (Parametri, tabella Clienti). Il minimo in vigore segue il mese dei Parametri, a tempo "
              "pieno; preavviso in giorni, un mese = 30 giorni. Fonti in docs/fonti.md.")
        widths(ws, {"A": 22, "B": 15, **{col(k): 13 for k in range(3, 26)}})
        header(ws, 4, ["Chiave", "CCNL", "Livello", "Minimo in vigore", "Minimo della prossima tranche", "Scatto",
                       "Dimissioni fino a 5 anni", "Dimissioni 6-10 anni", "Dimissioni oltre 10 anni",
                       "Licenziamento fino a 5 anni", "Licenziamento 6-10 anni", "Licenziamento oltre 10 anni",
                       "Minimo della tranche prima",
                       *[f"Tranche {n}: {x}" for n in range(1, 5) for x in ("dal", "minimo")]], height=44)
        first = 5
        i = first
        for k, g in C.CCNL.items():
            t = R.tabella(k)
            tranche = R.tranche(k)
            for lv, r in t.iterrows():
                put(ws, f"A{i}", f"{k}|{lv}", color=BLUE)
                put(ws, f"B{i}", k, color=BLUE)
                put(ws, f"C{i}", lv, color=BLUE)
                for letter, c in (("E", g["minimo_prossimo"]), ("F", "scatto"), ("M", g["minimo_prec"])):
                    put(ws, f"{letter}{i}", float(r[c]), color=BLUE, fmt=NUM2)
                # le tranche in ordine di data (N-U): vale l'ultima già cominciata nel mese dei Parametri
                for j, c in enumerate(tranche):
                    put(ws, f"{col(14 + 2 * j)}{i}", date(int(c[-7:-3]), int(c[-2:]), 1), color=BLUE, fmt="MM/YYYY")
                    put(ws, f"{col(15 + 2 * j)}{i}", float(r[c]), color=BLUE, fmt=NUM2)
                mese = self.R["mese"]
                put(ws, f"D{i}", f"=IF(AND(N(T{i})>0,T{i}<={mese}),U{i},IF(AND(N(R{i})>0,R{i}<={mese}),S{i},"
                                 f"IF(AND(N(P{i})>0,P{i}<={mese}),Q{i},O{i})))", fmt=NUM2)
                for j, giorni in enumerate([*g["preavviso"]["dimissioni"][lv], *g["preavviso"]["licenziamento"][lv]]):
                    put(ws, f"{col(7 + j)}{i}", giorni, color=BLUE, fmt="0.0" if giorni % 1 else "0")
                i += 1
        last = i - 1
        rng = lambda letter: f"CCNL!${letter}${first}:${letter}${last}"
        self.R.update({"key": rng("A"), "min": rng("D"), "min_next": rng("E"), "scatto": rng("F"),
                       "preavviso": f"CCNL!$G${first}:$L${last}"})
        # le regole che cambiano da un CCNL all'altro, una riga per CCNL
        r0 = last + 3
        put(ws, f"A{r0 - 1}", "Regole per CCNL", bold=True, size=11)
        header(ws, r0, ["CCNL", "Contratto", *[h for _, h, _ in REGOLE]], height=58)
        for k_, (k, g) in enumerate(C.CCNL.items(), start=r0 + 1):
            put(ws, f"A{k_}", k, color=BLUE)
            put(ws, f"B{k_}", g["nome"], color=BLUE)
            for j, (name, _, fmt) in enumerate(REGOLE):
                v = regole_ccnl(k)[name]
                put(ws, f"{col(3 + j)}{k_}", v, color=BLUE, fmt=fmt)
        rl = r0 + len(C.CCNL)
        self.R["rg_ccnl"] = f"CCNL!$A${r0 + 1}:$A${rl}"
        for j, (name, _, _) in enumerate(REGOLE):
            letter = col(3 + j)
            self.R[f"rg_{name}"] = f"CCNL!${letter}${r0 + 1}:${letter}${rl}"
        # le tabelle come sono nei file di data/, per vedere da dove viene ogni minimo
        r = rl + 3
        for k, g in C.CCNL.items():
            t = R.tabella(k).reset_index()
            put(ws, f"A{r}", f"{g['nome']}: data/{g['tabella'].name}", bold=True, size=11)
            header(ws, r + 1, list(t.columns), height=32)
            for n, row in enumerate(t.itertuples(index=False), start=r + 2):
                for j, v in enumerate(row):
                    put(ws, f"{col(1 + j)}{n}", v if j == 0 else float(v), color=BLUE, fmt=None if j == 0 else NUM2)
            r += len(t) + 4

    def tabelle_cf(self, ws) -> None:
        title(ws, "Codice fiscale: valori per il carattere di controllo", "DM 23 dicembre 1976: posizioni dispari e pari.")
        widths(ws, {"A": 10, "B": 12, "C": 12})
        header(ws, 4, ["Carattere", "Dispari", "Pari"], height=20)
        chars = "0123456789" + string.ascii_uppercase
        for i, c in enumerate(chars, start=5):
            put(ws, f"A{i}", c, color=BLUE)
            put(ws, f"B{i}", codice_fiscale.DISPARI[c], color=BLUE)
            put(ws, f"C{i}", codice_fiscale.PARI[c], color=BLUE)
        last = 4 + len(chars)
        self.R.update({"cf_c": f"'Codice fiscale'!$A$5:$A${last}", "cf_d": f"'Codice fiscale'!$B$5:$B${last}",
                       "cf_p": f"'Codice fiscale'!$C$5:$C${last}"})

    def agosto(self, ws) -> None:
        p = self.o["precedente"]
        title(ws, "Mese precedente: i cedolini del mese prima", "Netto, residuo ferie e anagrafica, per i controlli C05, C07 e C10. Nei dati di esempio: agosto 2026.")
        widths(ws, {"A": 12, "B": 9, "C": 14, "D": 14, "E": 9, "F": 10, "G": 12, "H": 14})
        header(ws, 4, ["Matricola", "Cliente", "Netto", "Residuo ferie", "Livello", "Part-time", "Superminimo",
                       "Data assunzione", "Retribuzione mensile", "Residuo permessi", "Scatti"], height=32)
        widths(ws, {"I": 14, "J": 12, "K": 12})
        first = 5
        for i, t in enumerate(p.itertuples(index=False), start=first):
            put(ws, f"A{i}", t.matricola, color=BLUE)
            put(ws, f"B{i}", t.cliente, color=BLUE)
            put(ws, f"C{i}", float(t.netto), color=BLUE, fmt=NUM2)
            put(ws, f"D{i}", float(t.ferie_residuo), color=BLUE, fmt=NUM4)
            put(ws, f"E{i}", str(t.livello), color=BLUE)
            put(ws, f"F{i}", float(t.part_time), color=BLUE)
            put(ws, f"G{i}", float(t.superminimo), color=BLUE, fmt=NUM2)
            put(ws, f"H{i}", date.fromisoformat(t.data_assunzione), color=BLUE, fmt="DD/MM/YYYY")
            put(ws, f"I{i}", R.centesimi(t.tabellare + t.scatti + t.superminimo), color=BLUE, fmt=NUM2)
            put(ws, f"J{i}", float(t.permessi_residuo), color=BLUE, fmt=NUM4)
            put(ws, f"K{i}", float(t.scatti), color=BLUE, fmt=NUM2)
        last = first + RIGHE - 1                 # spazio per incollare più righe
        self.R.update({"ag_m": f"'Mese precedente'!$A${first}:$A${last}", "ag_n": f"'Mese precedente'!$C${first}:$C${last}",
                       "ag_f": f"'Mese precedente'!$D${first}:$D${last}",
                       **{k: f"'Mese precedente'!${c}${first}:${c}${last}" for k, c in
                          (("ag_liv", "E"), ("ag_pt", "F"), ("ag_sup", "G"), ("ag_dat", "H"), ("ag_ret", "I"),
                           ("ag_perm", "J"), ("ag_sc", "K"))}})
        ws.freeze_panes = "A5"

    # ---- The checks ------------------------------------------------------------------------------
    def settembre(self, ws) -> None:
        R_, m, a = self.R, self.o["mese"], self.o["attesi"]
        title(ws, "Mese: cedolini e controlli (nei dati di esempio, settembre 2026)",
              f"Colonne A-W, AU-AV, AZ-BE, BQ-CF, CY-DE e DS-DT: i dati del software paghe (blu), fino a {RIGHE} righe. "
              "Le altre: "
              "valori attesi ed esiti, in formula.")
        inputs = ["matricola", "cliente", "codice_fiscale", "livello", "data_assunzione", "part_time", "evento",
                  "superminimo_assorbibile", "tabellare", "scatti_n", "scatti", "superminimo", "straordinari", "lordo",
                  "contributi_inps", "imponibile_irpef", "irpef", "altre_trattenute", "netto", "quota_tfr",
                  "ferie_maturate", "ferie_godute", "ferie_residuo"]
        heads = [s.replace("_", " ").capitalize() for s in inputs] + [
            "Tabellare atteso", "Mesi di servizio", "Scatti attesi", "Importo scatti atteso", "Contributi attesi",
            "TFR atteso", "Residuo mese prima", "Residuo atteso", "Lordo atteso", "Netto atteso", "Netto mese prima",
            "Variazione", "Controllo CF",
            "C01 Minimo", "C02 Scatti", "C03 INPS", "C04 TFR", "C05 Ferie", "C06 Quadratura", "C07 Variazione",
            "C09 Cod. fiscale", "C10 Anagrafica", "Errori",
            "Ratei 13ª", "Ratei 14ª", "Ratei 13ª attesi", "Ratei 14ª attesi", "C11 Ratei",
            "Data cessazione", "Tipo cessazione", "Giorni di preavviso", "Tredicesima pagata", "Quattordicesima pagata",
            "Ferie liquidate", "Retribuzione mensile", "Dodicesimi 13ª", "Dodicesimi 14ª", "Tredicesima attesa",
            "Quattordicesima attesa", "C12 Mensilità", "Ferie liquidate attese", "C13 Ferie", "Anni di servizio",
            "Preavviso minimo", "C14 Preavviso",
            "Malattia dal", "Malattia al", "Evento di malattia nell'anno", "Esente dai limiti di carenza",
            "Indennità malattia INPS", "Carenza pagata", "Maternità dal", "Maternità al", "Indennità maternità INPS",
            "Permessi maturati", "Permessi goduti", "Residuo permessi", "Fondo TFR al 31/12", "Quote TFR dell'anno",
            "Imponibile dell'anno", "TFR liquidato",
            "Retribuzione mese prima", "Retribuzione media giornaliera", "Giorni di carenza", "Giorni al 50%",
            "Giorni al 66,66%", "Malattia attesa", "C15 Malattia", "Quota di carenza dovuta", "C16 Carenza",
            "Maternità attesa", "C17 Maternità", "Residuo permessi mese prima", "Permessi maturati attesi",
            "Residuo permessi atteso", "C18 Permessi", "Coefficiente ISTAT %", "TFR atteso", "C19 TFR",
            "Cuneo: somma erogata", "Trattamento integrativo", "Imponibile fiscale dell'anno", "Giorni di lavoro nell'anno",
            "IRPEF trattenuta mesi prima", "Cuneo erogato mesi prima", "Tratt. integrativo mesi prima",
            "Reddito presunto dell'anno", "IRPEF attesa", "Cuneo atteso", "Tratt. integrativo atteso", "C20 IRPEF",
            "Frazione d'anno", "Imposta lorda dell'anno", "Detrazione rapportata", "Imposta netta dell'anno",
            "IRPEF di conguaglio attesa", "Cuneo di conguaglio atteso", "Tratt. integrativo di conguaglio atteso",
            "C21 Conguaglio",
            "Retribuzione tolta per l'assenza", "Integrazione del datore", "CCNL", "Imponibile di un mese normale",
            "Reddito presunto normale", "Netto normale", "Quota del netto garantita", "Netto garantito",
            "Netto prima delle altre trattenute", "Integrazione lorda attesa", "C22 Integrazione",
            "Indennità di preavviso", "Indennità di preavviso attesa", "C23 Indennità di preavviso"]
        header(ws, 4, heads, height=44)
        widths(ws, {**{col(k): 11 for k in range(1, len(heads) + 1)}, "C": 19, "G": 14})
        first = 5
        assert len(m) <= RIGHE, "più cedolini delle righe preparate nel foglio"
        last = first + RIGHE - 1
        self.rows = (first, last)
        for i, t in enumerate(m.itertuples(index=False), start=first):
            for j, name in enumerate(inputs):
                v = getattr(t, name)
                if name == "data_assunzione":
                    v = date.fromisoformat(v)
                elif name == "superminimo_assorbibile":
                    v = str(v).lower() == "true"
                elif isinstance(v, float) or name in ("part_time",):
                    v = float(v)
                elif name == "scatti_n":
                    v = int(v)
                put(ws, f"{col(1 + j)}{i}", plain(v), color=BLUE,
                    fmt="DD/MM/YYYY" if name == "data_assunzione" else (NUM4 if "ferie" in name else
                                                                         (NUM2 if isinstance(v, float) else None)))
            # i ratei vengono dopo le colonne calcolate, così le formule già scritte non si spostano
            put(ws, f"AU{i}", int(t.ratei_13), color=BLUE)
            put(ws, f"AV{i}", int(t.ratei_14), color=BLUE)
            # voci della cessazione, dopo i ratei: vuote se il dipendente resta
            if str(t.data_cessazione).strip():
                put(ws, f"AZ{i}", date.fromisoformat(t.data_cessazione), color=BLUE, fmt="DD/MM/YYYY")
                put(ws, f"BA{i}", t.tipo_cessazione, color=BLUE)
                put(ws, f"BB{i}", int(float(t.preavviso_giorni)), color=BLUE)
            for letter, name in (("BC", "tredicesima"), ("BD", "quattordicesima"), ("BE", "ferie_liquidate")):
                if str(getattr(t, name)).strip():
                    put(ws, f"{letter}{i}", float(getattr(t, name)), color=BLUE, fmt=NUM2)
            # assenze, permessi e TFR alla cessazione: dopo l'ultima colonna, vuoti se non c'è l'evento
            for letter, name, kind in NUOVE:
                v = str(getattr(t, name)).strip()
                if v in ("", "nan"):
                    continue
                v = (date.fromisoformat(v) if kind == "data" else v.lower() == "true" if kind == "sì/no"
                     else int(float(v)) if kind == "intero" else float(v))
                put(ws, f"{letter}{i}", v, color=BLUE, fmt="DD/MM/YYYY" if kind == "data" else
                    NUM4 if kind == "ore" else NUM2 if kind == "euro" else None)
        # le formule coprono RIGHE righe, così si possono incollare i cedolini di un cliente più grande;
        # le righe vuote restano vuote
        for i in range(first, last + 1):
            g = lambda expr, i=i: f'=IF($A{i}="","",{expr})'
            # il livello si cerca come testo: incollato da un export, "4" diventa spesso il numero 4
            # il CCNL del cliente (Parametri); un cliente che non c'è applica il Terziario. Il livello si cerca con il
            # CCNL, "terziario|4": incollato da un export, "4" diventa spesso il numero 4
            put(ws, f"DU{i}", g(f'IFERROR(INDEX({R_["cli_ccnl"]},MATCH(B{i},{R_["cli"]},0)),"terziario")'))
            chiave = f'MATCH($DU{i}&"|"&D{i}&"",{R_["key"]},0)'
            lookup = lambda rng, i=i, chiave=chiave: f"INDEX({rng},{chiave})"
            rg = lambda name, i=i: f"INDEX({R_['rg_' + name]},MATCH($DU{i},{R_['rg_ccnl']},0))"
            put(ws, f"X{i}", g(f'IFERROR(ROUND({lookup(R_["min"])}*F{i},2),"")'), fmt=NUM2)
            put(ws, f"Y{i}", g(f"(YEAR({R_['mese']})*12+MONTH({R_['mese']}))-(YEAR(E{i})*12+MONTH(E{i}))"))
            put(ws, f"Z{i}", g(f"MIN({rg('scatti_max')},MAX(0,INT((Y{i}-1)/(12*{rg('scatti_anni')}))))"))
            put(ws, f"AA{i}", g(f'IFERROR(ROUND({lookup(R_["scatto"])}*Z{i}*F{i},2),"")'), fmt=NUM2)
            aliq = f"INDEX({R_['cli_aliq']},MATCH(B{i},{R_['cli']},0))"
            # l'imponibile previdenziale è il lordo senza le indennità INPS di malattia e maternità (F41)
            prev = f"ROUND(ROUND(N{i}-N(BU{i})-N(BY{i}),2),0)"
            put(ws, f"AB{i}", g(f"ROUND({prev}*{aliq}+MAX(0,{prev}-{R_['prima_fascia']})"
                                f"*{R_['aggiuntiva']},2)"), fmt=NUM2)
            senza = f"IF({rg('quattordicesima_senza_scatti')}=1,K{i},0)"
            put(ws, f"AC{i}", g(f"ROUND(((I{i}+K{i}+L{i})*{rg('mensilita')}-{senza})/{R_['divisore_tfr']}/12,2)"),
                fmt=NUM2)
            put(ws, f"AD{i}", g(f'IFERROR(INDEX({R_["ag_f"]},MATCH(A{i},{R_["ag_m"]},0)),0)'), color=GREEN, fmt=NUM4)
            fine_m = f"EOMONTH({R_['mese']},0)"
            anni = (f"(YEAR({fine_m})-YEAR(E{i})-IF(OR(MONTH({fine_m})<MONTH(E{i}),"
                    f"AND(MONTH({fine_m})=MONTH(E{i}),DAY({fine_m})<DAY(E{i}))),1,0))")
            ferie_anno = f"IF({anni}>=18,{rg('ferie_18')},IF({anni}>=10,{rg('ferie_10')},{rg('ferie_0')}))"
            put(ws, f"AE{i}", g(f"ROUND(AD{i}+ROUND({ferie_anno}/12,4)-V{i},4)"), fmt=NUM4)
            put(ws, f"AF{i}", g(f"ROUND(I{i}+K{i}+L{i}+M{i}+N(BC{i})+N(BD{i})+N(BE{i})-N(DS{i})+N(BU{i})+N(BV{i})"
                                f"+N(BY{i})+N(DT{i}),2)"), fmt=NUM2)
            put(ws, f"AG{i}", g(f"ROUND(N{i}-O{i}-Q{i}-R{i}+N(CY{i})+N(CZ{i}),2)"), fmt=NUM2)
            put(ws, f"AH{i}", g(f'IFERROR(INDEX({R_["ag_n"]},MATCH(A{i},{R_["ag_m"]},0)),"")'), color=GREEN, fmt=NUM2)
            put(ws, f"AI{i}", g(f'IF(AH{i}="","",S{i}/AH{i}-1)'), fmt=PCT)
            odd = "{1,3,5,7,9,11,13,15}"
            even = "{2,4,6,8,10,12,14}"
            put(ws, f"AJ{i}", g(f"CHAR(65+MOD(SUMPRODUCT(SUMIF({R_['cf_c']},MID(C{i},{odd},1),{R_['cf_d']}))"
                                f"+SUMPRODUCT(SUMIF({R_['cf_c']},MID(C{i},{even},1),{R_['cf_p']})),26))"))
            tol, tolf = R_["tolleranza"], R_["tolleranza_ferie"]
            # un livello che non è nel CCNL è un errore di C01 (come in Python); C02 allora tace
            put(ws, f"AK{i}", g(f'IF(ISNUMBER(X{i}),IF(ABS(I{i}-X{i})>{tol},"ERRORE","OK"),"ERRORE")'))
            put(ws, f"AL{i}", g(f'IF(ISNUMBER(AA{i}),IF(ABS(K{i}-AA{i})>{tol},"ERRORE","OK"),"OK")'))
            put(ws, f"AM{i}", g(f'IF(ABS(O{i}-AB{i})>{tol},"ERRORE","OK")'))
            put(ws, f"AN{i}", g(f'IF(ABS(T{i}-AC{i})>{tol},"ERRORE","OK")'))
            put(ws, f"AO{i}", g(f'IF(ABS(W{i}-AE{i})>{tolf},"ERRORE","OK")'))
            put(ws, f"AP{i}", g(f'IF(OR(ABS(N{i}-AF{i})>{tol},ABS(S{i}-AG{i})>{tol}),"ERRORE","OK")'))
            put(ws, f"AQ{i}", g(f'IF(AI{i}="","OK",IF(AND(ABS(AI{i})>{R_["soglia"]},G{i}=""),"ERRORE","OK"))'))
            put(ws, f"AR{i}", g(f'IF(AND(LEN(C{i})=16,RIGHT(C{i},1)=AJ{i}),"OK","ERRORE")'))
            ag = lambda rng, i=i: f"INDEX({R_[rng]},MATCH(A{i},{R_['ag_m']},0))"
            cambio = (f"OR({ag('ag_liv')}&\"\"<>D{i}&\"\",ABS({ag('ag_pt')}-F{i})>{tol},"
                      f"ABS({ag('ag_sup')}-L{i})>{tol},{ag('ag_dat')}<>E{i})")
            put(ws, f"AS{i}", g(f'IF(ISNA(MATCH(A{i},{R_["ag_m"]},0)),"OK",IF(AND(G{i}="",{cambio}),"ERRORE","OK"))'))
            put(ws, f"AT{i}", g(f'COUNTIF(AK{i}:AS{i},"ERRORE")+COUNTIF(AY{i},"ERRORE")+COUNTIF(BK{i},"ERRORE")'
                                f'+COUNTIF(BM{i},"ERRORE")+COUNTIF(BP{i},"ERRORE")+COUNTIF(CM{i},"ERRORE")'
                                f'+COUNTIF(CO{i},"ERRORE")+COUNTIF(CQ{i},"ERRORE")+COUNTIF(CU{i},"ERRORE")'
                                f'+COUNTIF(CX{i},"ERRORE")+COUNTIF(DJ{i},"ERRORE")+COUNTIF(DR{i},"ERRORE")'
                                f'+COUNTIF(EC{i},"ERRORE")+COUNTIF(EF{i},"ERRORE")'),
                bold=True)
            # C11: dodicesimi dal 1° gennaio (13ª) e dal 1° luglio (14ª); il mese di assunzione conta se ha almeno
            # "giorni_mese" giorni di servizio
            mese, gm = R_["mese"], rg("giorni_mese_intero")
            dopo = (f"(YEAR({mese})*12+MONTH({mese}))-(YEAR(E{i})*12+MONTH(E{i}))"
                    f"+IF(DAY(EOMONTH(E{i},0))-DAY(E{i})+1>={gm},1,0)")
            inizio14 = f"DATE(YEAR({mese})-IF(MONTH({mese})<7,1,0),7,1)"

            # dodicesimi da `inizio` fino al giorno `fine`, con la regola dei giorni del CCNL al primo e all'ultimo mese;
            # se il CCNL somma le frazioni (Turismo) e tutti e due i mesi sono parziali, un dodicesimo ogni 30 giorni
            def fino_a(fine: str, inizio: str, i=i, gm=gm, rg=rg) -> str:
                da = f"MAX(E{i},{inizio})"
                stesso = f"(YEAR({fine})*12+MONTH({fine}))=(YEAR({da})*12+MONTH({da}))"
                mezzo = f"(YEAR({fine})*12+MONTH({fine}))-(YEAR({da})*12+MONTH({da}))-1"
                f1, f2 = f"(DAY(EOMONTH({da},0))-DAY({da})+1)", f"DAY({fine})"
                somma = f"AND({rg('somma_frazioni')}=1,DAY({da})>1,{fine}<EOMONTH({fine},0))"
                return (f"IF({fine}<{da},0,IF({stesso},IF({fine}-{da}+1>={gm},1,0),IF({somma},"
                        f"{mezzo}+INT(({f1}+{f2})/30)+IF(MOD({f1}+{f2},30)>={gm},1,0),"
                        f"{mezzo}+IF({f1}>={gm},1,0)+IF({f2}>={gm},1,0))))")
            uscita13, uscita14 = f"DATE(YEAR(AZ{i}),1,1)", f"DATE(YEAR(AZ{i})-IF(MONTH(AZ{i})<7,1,0),7,1)"
            # C11: per chi lascia nel mese, i dodicesimi si contano fino alla data di uscita
            put(ws, f"AW{i}", g(f'IF(AZ{i}<>"",{fino_a(f"AZ{i}", uscita13)},'
                                f"IF(E{i}<=DATE(YEAR({mese}),1,1),MONTH({mese}),{dopo}))"))
            # senza quattordicesima (Metalmeccanico) i dodicesimi sono zero
            put(ws, f"AX{i}", g(f'IF({rg("mensilita")}<14,0,IF(AZ{i}<>"",{fino_a(f"AZ{i}", uscita14)},'
                                f"IF(E{i}<={inizio14},(YEAR({mese})*12+MONTH({mese}))-(YEAR({inizio14})*12"
                                f"+MONTH({inizio14}))+1,{dopo})))"))
            put(ws, f"AY{i}", g(f'IF(OR(AU{i}="",AV{i}=""),"OK",IF(OR(AU{i}<>AW{i},AV{i}<>AX{i}),"ERRORE","OK"))'))
            # C12-C14
            tol, dg = R_["tolleranza"], rg("divisore_giornaliero")
            giugno = f"DATE(YEAR({mese}),6,30)"
            put(ws, f"BF{i}", g(f"ROUND(I{i}+K{i}+L{i},2)"), fmt=NUM2)
            put(ws, f"BG{i}", g(f"AW{i}"))
            # una quattordicesima pagata da luglio in poi a chi resta è quella del periodo chiuso il 30 giugno
            put(ws, f"BH{i}", g(f'IF({rg("mensilita")}<14,0,IF(AND(AZ{i}="",MONTH({mese})>=7),'
                                f'{fino_a(giugno, f"DATE(YEAR({mese})-1,7,1)")},AX{i}))'))
            put(ws, f"BI{i}", g(f"ROUND(BF{i}*BG{i}/12,2)"), fmt=NUM2)
            # nel Turismo la quattordicesima si calcola senza gli scatti
            put(ws, f"BJ{i}", g(f"ROUND(IF({rg('quattordicesima_senza_scatti')}=1,ROUND(BF{i}-K{i},2),BF{i})"
                                f"*BH{i}/12,2)"), fmt=NUM2)
            put(ws, f"BK{i}", g(f'IF(IF(BC{i}="",FALSE,ABS(BC{i}-BI{i})>{tol}),"ERRORE",'
                                f'IF(IF(BD{i}="",FALSE,ABS(BD{i}-BJ{i})>{tol}),"ERRORE","OK"))'))
            put(ws, f"BL{i}", g(f'IF(AZ{i}="","",ROUND(BF{i}/{dg}*W{i},2))'), fmt=NUM2)
            put(ws, f"BM{i}", g(f'IF(OR(AZ{i}="",BE{i}=""),"OK",IF(ABS(BE{i}-BL{i})>{tol},"ERRORE","OK"))'))
            put(ws, f"BN{i}", g(f'IF(AZ{i}="","",YEAR(AZ{i})-YEAR(E{i})-IF(OR(MONTH(AZ{i})<MONTH(E{i}),'
                                f'AND(MONTH(AZ{i})=MONTH(E{i}),DAY(AZ{i})<DAY(E{i}))),1,0))'))
            put(ws, f"BO{i}", g(f'IF(OR(AZ{i}="",AND(TRIM(BA{i})<>"dimissioni",TRIM(BA{i})<>"licenziamento")),"",'
                                f'IFERROR(INDEX({R_["preavviso"]},{chiave},'
                                f'IF(TRIM(BA{i})="licenziamento",3,0)+IF(BN{i}<5,1,IF(BN{i}<10,2,3))),""))'))
            # C14 vale solo senza indennità sul cedolino; con l'indennità, il conto è di C23
            put(ws, f"BP{i}", g(f'IF(OR(BO{i}="",BB{i}="",ED{i}<>""),"OK",IF(BB{i}<BO{i},"ERRORE","OK"))'))
            # C23: i giorni non dati per la retribuzione dell'anno / 12 / 30, ratei compresi; - nelle dimissioni
            annua = f'(BF{i}*{rg("mensilita")}-IF({rg("quattordicesima_senza_scatti")}=1,K{i},0))'
            put(ws, f"EE{i}", g(f'IF(OR(BO{i}="",BB{i}=""),"",IF(TRIM(BA{i})="licenziamento",1,-1)'
                                f'*ROUND(MAX(0,BO{i}-BB{i})*({annua}/12/30),2))'), fmt=NUM2)
            put(ws, f"EF{i}", g(f'IF(OR(ED{i}="",EE{i}=""),"OK",IF(ABS(ED{i}-EE{i})>{tol},"ERRORE","OK"))'))
            # C15-C17: indennità INPS anticipate e carenza, sulla retribuzione del mese prima
            fine_mese = f"EOMONTH({mese},0)"
            put(ws, f"CG{i}", g(f'IFERROR(INDEX({R_["ag_ret"]},MATCH(A{i},{R_["ag_m"]},0)),"")'), color=GREEN, fmt=NUM2)
            sc_prec = f'IFERROR(INDEX({R_["ag_sc"]},MATCH(A{i},{R_["ag_m"]},0)),0)'
            put(ws, f"CH{i}", g(f'IF(CG{i}="","",ROUND((CG{i}*{rg("mensilita")}-IF({rg("quattordicesima_senza_scatti")}=1,'
                                f'{sc_prec},0))/12/{R_["divisore_rmgg"]},2))'), fmt=NUM2)

            def giorni(da: str, a: str, i=i, fine_mese=fine_mese, mese=mese) -> str:
                """Giorni dell'evento di malattia tra il giorno `da` e il giorno `a`, dentro il mese."""
                return (f"MAX(0,MIN({a},BR{i},{fine_mese})-MAX({da},BQ{i},{mese})+1)")
            k = lambda n, i=i: f"BQ{i}+{n}-1"          # il giorno n dell'evento
            put(ws, f"CI{i}", g(f'IF(BQ{i}="","",{giorni(f"BQ{i}", k(R_["carenza"]))})'))
            put(ws, f"CJ{i}", g(f'IF(BQ{i}="","",{giorni(k(R_["carenza"] + "+1"), k(R_["f1"]))})'))
            put(ws, f"CK{i}", g(f'IF(BQ{i}="","",{giorni(k(R_["f1"] + "+1"), k(R_["f2"]))})'))
            # gli impiegati dell'industria non hanno l'indennità INPS: attesa zero
            put(ws, f"CL{i}", g(f'IF(OR(BQ{i}="",CH{i}=""),"",IF(BQ{i}<{mese},"",IF({rg("malattia_inps")}=0,0,'
                                f'ROUND(CH{i}*{rg("p1")}*CJ{i}+CH{i}*{rg("p2")}*CK{i},2))))'), fmt=NUM2)
            put(ws, f"CM{i}", g(f'IF(OR(CL{i}="",BU{i}=""),"OK",IF(ABS(BU{i}-CL{i})>{tol},"ERRORE","OK"))'))
            esente = f'ISNUMBER(MATCH(LOWER(TRIM(BT{i}&"")),{{"true","vero","1","si","sì","yes","x"}},0))'
            durata, regola = f"(BR{i}-BQ{i}+1)", rg("carenza")
            terziario = (f'IF(AND(BS{i}>=1,BS{i}<=ROWS({R_["carenza_pct"]})),INDEX({R_["carenza_pct"]},BS{i}),0)')
            metal = (f'IF(OR({durata}>{R_["car_m_dur"]},BS{i}<{R_["car_m_dal"]}),1,'
                     f'IF(BS{i}={R_["car_m_dal"]},{R_["car_m_q1"]},{R_["car_m_q2"]}))')
            put(ws, f"CN{i}", g(f'IF(OR(BQ{i}="",BS{i}=""),"",IF({regola}="turismo",IF({durata}>{R_["car_t_dur"]},1,0),'
                                f'IF(OR({esente},{regola}="logistica"),1,IF({regola}="metalmeccanico",{metal},'
                                f'{terziario}))))'), fmt="0%")
            put(ws, f"CO{i}", g(f'IF(OR(CN{i}="",N(CI{i})=0),"OK",IF(OR(AND(CN{i}=0,N(BV{i})>{tol}),'
                                f'AND(CN{i}>0,N(BV{i})<={tol})),"ERRORE","OK"))'))
            put(ws, f"CP{i}", g(f'IF(OR(BW{i}="",CH{i}="",BY{i}=""),"",IF(BW{i}<{mese},"",'
                                f'ROUND(CH{i}*{R_["maternita"]}*MAX(0,MIN(BX{i},{fine_mese})-MAX(BW{i},{mese})+1),2)))'),
                fmt=NUM2)
            put(ws, f"CQ{i}", g(f'IF(OR(CP{i}="",BY{i}=""),"OK",IF(ABS(BY{i}-CP{i})>{tol},"ERRORE","OK"))'))
            # C18: permessi maturati nel mese, con la regola dei nuovi assunti e il part-time
            dip = f"INDEX({R_['cli_dip']},MATCH(B{i},{R_['cli']},0))"
            data_rol = rg("rol_data")
            quota = f"IF(AND(N({data_rol})>0,E{i}>{data_rol}),IF({anni}<2,0,IF({anni}<4,0.5,1)),1)"
            put(ws, f"CR{i}", g(f'IFERROR(INDEX({R_["ag_perm"]},MATCH(A{i},{R_["ag_m"]},0)),0)'), color=GREEN, fmt=NUM4)
            put(ws, f"CS{i}", g(f"IFERROR(ROUND((IF({dip}>{R_['rol_soglia']},{rg('rol_oltre')},{rg('rol_15')})*{quota}"
                                f"+{rg('ex_festivita')})/12*F{i},4),\"\")"), fmt=NUM4)
            put(ws, f"CT{i}", g(f'IF(CS{i}="","",ROUND(CR{i}+CS{i}-N(CA{i}),4))'), fmt=NUM4)
            put(ws, f"CU{i}", g(f'IF(OR(CB{i}="",CT{i}=""),"OK",IF(ABS(CB{i}-CT{i})>{R_["tolleranza_ore"]},"ERRORE","OK"))'))
            # C19: TFR alla cessazione, con il coefficiente ISTAT del mese (il mese conta dal 15)
            mm = f"IF(DAY(AZ{i})>=15,MONTH(AZ{i}),MONTH(AZ{i})-1)"
            foi = f"INDEX({R_['foi_val']},MATCH(DATE(YEAR(AZ{i}),{mm},1),{R_['foi_mese']},0))"
            put(ws, f"CV{i}", g(f'IF(AZ{i}="","",IF({mm}=0,0,IFERROR(ROUND({R_["tfr_fisso"]}*{mm}/12+{R_["tfr_quota"]}'
                                f'*(({foi}*{R_["foi_racc"]}/{R_["foi_dic"]}-1)*100),6),"")))'), fmt="0.000000")
            riv = f"ROUND(CC{i}*CV{i}/100,2)"
            put(ws, f"CW{i}", g(f'IF(OR(CV{i}="",CC{i}="",CD{i}="",CE{i}=""),"",ROUND(CC{i}+{riv}'
                                f'-ROUND({riv}*{R_["imposta_tfr"]},2)+CD{i}-ROUND(CE{i}*{R_["contributo_tfr"]},2),2))'),
                fmt=NUM2)
            put(ws, f"CX{i}", g(f'IF(OR(CW{i}="",CF{i}=""),"OK",IF(ABS(CF{i}-CW{i})>{tol},"ERRORE","OK"))'))
            # C20: la ritenuta del mese e le somme del cuneo e del trattamento integrativo, per chi non esce
            put(ws, f"DF{i}", g(f"P{i}*{rg('mensilita')}"), fmt=NUM2)
            put(ws, f"DG{i}", g(f"ROUND(MAX(0,{self.lorda(f'P{i}', 12)}-{self.det13(f'DF{i}')}/12"
                                f"-{self.detc(f'DF{i}')}/12),2)"), fmt=NUM2)
            put(ws, f"DH{i}", g(f"IF(DF{i}<={R_['cu_soglia']},ROUND(P{i}*{self.pct(f'DF{i}')},2),0)"), fmt=NUM2)
            put(ws, f"DI{i}", g(f"ROUND({self.ti(f'DF{i}', self.lorda(f'DF{i}', 1), self.det13(f'DF{i}'), '1')}/12,2)"),
                fmt=NUM2)
            put(ws, f"DJ{i}", g(f'IF(AZ{i}<>"","OK",IF(OR(ABS(Q{i}-DG{i})>{tol},ABS(N(CY{i})-DH{i})>{tol},'
                                f'ABS(N(CZ{i})-DI{i})>{tol}),"ERRORE","OK"))'))
            # C21: il conguaglio alla cessazione, quando il cedolino porta i dati dell'anno
            pieno = f'AND(AZ{i}<>"",DA{i}<>"",DB{i}<>"",DC{i}<>"",DD{i}<>"",DE{i}<>"")'
            put(ws, f"DK{i}", g(f'IF({pieno},DB{i}/{R_["giorni_anno"]},"")'), fmt="0.000000")
            put(ws, f"DL{i}", g(f'IF(DK{i}="","",{self.lorda(f"DA{i}", 1)})'), fmt=NUM2)
            put(ws, f"DM{i}", g(f'IF(DK{i}="","",IF(DA{i}<={R_["det_s1"]},MAX({self.det13(f"DA{i}")}*DK{i},'
                                f'{R_["det_min"]}),{self.det13(f"DA{i}")}*DK{i}))'), fmt=NUM2)
            put(ws, f"DN{i}", g(f'IF(DK{i}="","",ROUND(MAX(0,DL{i}-DM{i}-{self.detc(f"DA{i}")}*DK{i}),2))'), fmt=NUM2)
            put(ws, f"DO{i}", g(f'IF(DK{i}="","",ROUND(DN{i}-DC{i},2))'), fmt=NUM2)
            annuo = f"DA{i}*{R_['giorni_anno']}/DB{i}"
            put(ws, f"DP{i}", g(f'IF(DK{i}="","",ROUND(IF(DA{i}<={R_["cu_soglia"]},'
                                f'ROUND(DA{i}*{self.pct(annuo)},2),0)-DD{i},2))'), fmt=NUM2)
            put(ws, f"DQ{i}", g(f'IF(DK{i}="","",ROUND(ROUND({self.ti(f"DA{i}", f"DL{i}", f"DM{i}", f"DK{i}")},2)'
                                f'-DE{i},2))'), fmt=NUM2)
            put(ws, f"DR{i}", g(f'IF(DK{i}="","OK",IF(OR(ABS(Q{i}-DO{i})>{tol},ABS(N(CY{i})-DP{i})>{tol},'
                                f'ABS(N(CZ{i})-DQ{i})>{tol}),"ERRORE","OK"))'))
            # C22: l'integrazione del datore nel mese con l'assenza. Sul netto (Terziario): il netto di un mese
            # normale, con contributi e IRPEF di C20, per la quota garantita; sul lordo (Metalmeccanico, Logistica):
            # la retribuzione dei giorni dopo la carenza, meno l'indennità INPS
            base = rg("integrazione")
            r0 = f"ROUND(BF{i},0)"
            put(ws, f"DV{i}", g(f"ROUND(BF{i}-ROUND({r0}*{aliq}+MAX(0,{r0}-{R_['prima_fascia']})*{R_['aggiuntiva']},2),2)"),
                fmt=NUM2)
            put(ws, f"DW{i}", g(f"DV{i}*{rg('mensilita')}"), fmt=NUM2)
            irpef0 = f"ROUND(MAX(0,{self.lorda(f'DV{i}', 12)}-{self.det13(f'DW{i}')}/12-{self.detc(f'DW{i}')}/12),2)"
            cuneo0 = f"IF(DW{i}<={R_['cu_soglia']},ROUND(DV{i}*{self.pct(f'DW{i}')},2),0)"
            ti0 = f"ROUND({self.ti(f'DW{i}', self.lorda(f'DW{i}', 1), self.det13(f'DW{i}'), '1')}/12,2)"
            put(ws, f"DX{i}", g(f"ROUND(DV{i}-{irpef0}+{cuneo0}+{ti0},2)"), fmt=NUM2)
            in_mese = f"AND(BQ{i}<>\"\",BQ{i}>={mese})"
            mat = f"AND(BW{i}<>\"\",BY{i}<>\"\",CG{i}<>\"\",BW{i}>={mese})"
            gg = f"DAY({fine_mese})"
            assenti = f"MAX(0,MIN(BR{i},{fine_mese})-MAX(BQ{i},{mese})+1)"
            put(ws, f"DY{i}", g(f'IF({in_mese},IF({base}<>"netto","",({gg}-{assenti}+N(CI{i})*N(CN{i})'
                                f'+N(CJ{i})*{rg("q1")}+N(CK{i})*{rg("q2")})/{gg}),'
                                f'IF({rg("maternita_netto")}=1,{gg}/{gg},""))'), fmt="0.0000%")
            put(ws, f"DZ{i}", g(f'IF(DY{i}="","",ROUND(DX{i}*DY{i},2))'), fmt=NUM2)
            put(ws, f"EA{i}", g(f"ROUND(S{i}+R{i},2)"), fmt=NUM2)
            put(ws, f"EB{i}", g(f'IF(AND({base}="lordo",{in_mese}),ROUND(MAX(0,BF{i}*(N(CJ{i})*{rg("q1")}'
                                f'+N(CK{i})*{rg("q2")})/{gg}-N(BU{i})),2),"")'), fmt=NUM2)
            put(ws, f"EC{i}", g(f'IF(OR(AND(NOT({in_mese}),NOT({mat})),DS{i}=""),"OK",IF(DY{i}<>"",'
                                f'IF(EA{i}<DZ{i}-{tol},"ERRORE","OK"),IF(AND({base}="lordo",{in_mese}),'
                                f'IF(N(DT{i})<EB{i}-{tol},"ERRORE","OK"),"OK")))'))
        prec_by = {p.matricola: p for p in self.o["precedente"].itertuples(index=False)}
        for i, t in enumerate(m.itertuples(index=False), start=first):
            k = i - first
            kc = R.ccnl_cliente(t.cliente)
            mensile = R.centesimi(t.tabellare + t.scatti + t.superminimo)
            if k % 8 == 0 or kc != R.T:
                self.check("Mese", f"{t.matricola} CCNL", kc, f"Mese!DU{i}")
            if str(t.data_cessazione).strip():
                ces = date.fromisoformat(t.data_cessazione)
                assunto = date.fromisoformat(t.data_assunzione)
                n13, n14 = R.ratei_al(assunto, C.MESE, ces, kc)
                self.check("Mese", f"{t.matricola} ratei 13ª alla cessazione", float(n13), f"Mese!AW{i}")
                self.check("Mese", f"{t.matricola} ratei 14ª alla cessazione", float(n14), f"Mese!AX{i}")
                self.check("Mese", f"{t.matricola} tredicesima attesa", R.mensilita_aggiuntiva(mensile, n13),
                           f"Mese!BI{i}")
                self.check("Mese", f"{t.matricola} quattordicesima attesa", R.mensilita_aggiuntiva(
                    R.base_quattordicesima(mensile, t.scatti, kc), n14), f"Mese!BJ{i}")
                self.check("Mese", f"{t.matricola} ferie liquidate attese",
                           R.ferie_non_godute(mensile, t.ferie_residuo, kc), f"Mese!BL{i}")
                if t.tipo_cessazione in C.PREAVVISO:
                    self.check("Mese", f"{t.matricola} preavviso minimo", float(R.preavviso_minimo(
                        t.tipo_cessazione, str(t.livello), assunto, ces, kc)), f"Mese!BO{i}")
                    self.check("Mese", f"{t.matricola} indennità di preavviso attesa", R.indennita_preavviso(
                        t.tipo_cessazione, str(t.livello), assunto, ces, float(t.preavviso_giorni), mensile, t.scatti,
                        kc), f"Mese!EE{i}")
                if str(t.tfr_liquidato).strip():           # C19, come in Python, solo con i dati del TFR
                    self.check("Mese", f"{t.matricola} coefficiente ISTAT", R.coefficiente_tfr(ces), f"Mese!CV{i}")
                    self.check("Mese", f"{t.matricola} TFR atteso", R.tfr_liquidato(
                        float(t.fondo_tfr_prec), float(t.tfr_quote_anno), float(t.imponibile_anno), ces),
                        f"Mese!CW{i}")
                if str(t.imponibile_fiscale_anno).strip():
                    cg = R.conguaglio_cessazione(float(t.imponibile_fiscale_anno), int(float(t.giorni_lavoro_anno)),
                                                 float(t.ritenute_anno_prec), float(t.cuneo_anno_prec),
                                                 float(t.ti_anno_prec))
                    self.check("Mese", f"{t.matricola} imposta netta dell'anno", cg["imposta_netta"], f"Mese!DN{i}")
                    for letter, key in (("DO", "irpef"), ("DP", "bonus_cuneo"), ("DQ", "trattamento_integrativo")):
                        self.check("Mese", f"{t.matricola} conguaglio {key}", cg[key], f"Mese!{letter}{i}")
            else:
                im = R.irpef_mese(float(t.imponibile_irpef), R.regola(kc)["mensilita"])
                if k % 3 == 0 or (im["bonus_cuneo"] or im["trattamento_integrativo"]):
                    for letter, key in (("DG", "irpef"), ("DH", "bonus_cuneo"), ("DI", "trattamento_integrativo")):
                        self.check("Mese", f"{t.matricola} {key} atteso", im[key], f"Mese!{letter}{i}")
            p = prec_by.get(t.matricola)
            base = None if p is None else R.centesimi(p.tabellare + p.scatti + p.superminimo)
            malattia, q = None, None
            if str(t.malattia_dal).strip() and base is not None:
                dal, al = date.fromisoformat(t.malattia_dal), date.fromisoformat(t.malattia_al)
                malattia = (dal, al)
                quota = R.carenza_percentuale(int(t.malattia_evento_n), str(t.malattia_esente).lower() == "true", kc,
                                              (al - dal).days + 1)
                self.check("Mese", f"{t.matricola} malattia attesa",
                           R.indennita_malattia(base, dal, al, C.MESE, p.scatti, kc), f"Mese!CL{i}")
                self.check("Mese", f"{t.matricola} quota di carenza", quota, f"Mese!CN{i}")
                lorda = R.integrazione_lorda(mensile, float(t.malattia_inps), dal, al, C.MESE, kc)
                if lorda is not None:
                    self.check("Mese", f"{t.matricola} integrazione lorda attesa", lorda, f"Mese!EB{i}")
                q = R.quota_netto_garantita(C.MESE, kc, malattia, quota)
            if str(t.maternita_dal).strip() and base is not None:
                self.check("Mese", f"{t.matricola} maternità attesa", R.indennita_maternita(
                    base, date.fromisoformat(t.maternita_dal), date.fromisoformat(t.maternita_al), C.MESE, p.scatti,
                    kc), f"Mese!CP{i}")
                if malattia is None:
                    q = R.quota_netto_garantita(C.MESE, kc)
            if (malattia or str(t.maternita_dal).strip()) and base is not None and q is not None:
                self.check("Mese", f"{t.matricola} netto normale", R.netto_normale(mensile, t.cliente), f"Mese!DX{i}")
                self.check("Mese", f"{t.matricola} quota del netto garantita", q, f"Mese!DY{i}")
                self.check("Mese", f"{t.matricola} netto garantito", R.netto_garantito(mensile, t.cliente, q),
                           f"Mese!DZ{i}")
            if k % 6 == 0:
                for letter, name in (("X", "tabellare"), ("Z", "scatti_n"), ("AA", "scatti"), ("AB", "contributi_inps"),
                                     ("AC", "quota_tfr"), ("AE", "ferie_residuo"), ("AG", "netto"), ("AW", "ratei_13"),
                                     ("AX", "ratei_14"), ("CS", "permessi_maturati"), ("CT", "permessi_residuo"),
                                     ("AF", "lordo")):
                    self.check("Mese", f"{t.matricola} {name} atteso", a.loc[k, name], f"Mese!{letter}{i}")
        esito_rule(ws, f"AK{first}:AS{last}")
        esito_rule(ws, f"AY{first}:AY{last}")
        for letter in ("BK", "BM", "BP", "CM", "CO", "CQ", "CU", "CX", "DJ", "DR", "EC", "EF"):
            esito_rule(ws, f"{letter}{first}:{letter}{last}")
        E = lambda letter: f"Mese!${letter}${first}:${letter}${last}"
        self.R.update({"s_cli": E("B"), "s_m": E("A"), "s_irpef": E("Q"), "s_inps": E("O"), "s_err": E("AT"),
                       **{f"s_{c}": E(letter) for c, letter in zip(
                           ["C01", "C02", "C03", "C04", "C05", "C06", "C07", "C09", "C10", "C11", "C12", "C13", "C14",
                            "C15", "C16", "C17", "C18", "C19", "C20", "C21", "C22", "C23"],
                           ["AK", "AL", "AM", "AN", "AO", "AP", "AQ", "AR", "AS", "AY", "BK", "BM", "BP",
                            "CM", "CO", "CQ", "CU", "CX", "DJ", "DR", "EC", "EF"], strict=True)}})
        # each Python finding must be an ERRORE in the sheet, and every other row OK
        an = self.o["anomalie"]
        colonna = {"C01": "AK", "C02": "AL", "C03": "AM", "C04": "AN", "C05": "AO", "C06": "AP", "C07": "AQ", "C09": "AR",
                   "C10": "AS", "C11": "AY", "C12": "BK", "C13": "BM", "C14": "BP", "C15": "CM", "C16": "CO",
                   "C17": "CQ", "C18": "CU", "C19": "CX", "C20": "DJ", "C21": "DR", "C22": "EC",
                   "C23": "EF"}
        trovate = set(zip(an["controllo"], an["matricola"], strict=True))
        for k, t in enumerate(m.itertuples(index=False)):
            for codice, letter in colonna.items():
                if (codice, t.matricola) in trovate or k % 10 == 0:
                    esito = "ERRORE" if (codice, t.matricola) in trovate else "OK"
                    self.check("Mese", f"{t.matricola} {codice}", esito, f"Mese!{letter}{first + k}")
        ws.freeze_panes = "D5"
        ws.auto_filter.ref = f"A4:EF{last}"

    # ---- Un anno intero e gli errori di configurazione (anno.py) ----------------------------------------------------
    def anno(self, ws) -> None:
        mesi, e = self.an["mesi"], self.an["errori"]
        title(ws, "Un anno intero, gennaio-dicembre 2026, e nove errori di configurazione",
              "Dati di src/anno.py (sezione 5 del rapporto). In blu i risultati della simulazione, in nero le formule.")
        widths(ws, {"A": 12, "B": 44, "C": 12, "D": 9, "E": 11, "F": 11, "G": 11, "H": 13, "I": 13, "J": 13,
                    "K": 13, "L": 15, "M": 14})
        put(ws, "A4", "L'anno pulito: segnalazioni per mese", bold=True, size=11)
        header(ws, 5, ["Mese", "", "Cedolini", "", "Segnalazioni", "Ogni 100 cedolini"])
        r0 = 6
        for k, t in enumerate(mesi.itertuples(index=False), start=r0):
            put(ws, f"A{k}", date.fromisoformat(t.mese + "-01"), color=BLUE, fmt="MM/YYYY")
            put(ws, f"C{k}", int(t.cedolini), color=BLUE)
            put(ws, f"E{k}", int(t.segnalazioni), color=BLUE)
            put(ws, f"F{k}", f"=ROUND(E{k}/C{k}*100,2)", fmt=NUM2)
        tot = r0 + len(mesi)
        put(ws, f"A{tot}", "Anno", bold=True)
        put(ws, f"C{tot}", f"=SUM(C{r0}:C{tot - 1})", bold=True)
        put(ws, f"E{tot}", f"=SUM(E{r0}:E{tot - 1})", bold=True)
        put(ws, f"F{tot}", f"=ROUND(E{tot}/C{tot}*100,2)", bold=True, fmt=NUM2)
        self.check("Anno", "cedolini dell'anno", int(mesi["cedolini"].sum()), f"Anno!C{tot}")
        self.check("Anno", "segnalazioni nell'anno pulito", int(mesi["segnalazioni"].sum()), f"Anno!E{tot}")
        h = tot + 3
        put(ws, f"A{h - 1}", "Nove errori di configurazione, ricalcolati a cascata come farebbe il software", bold=True,
            size=11)
        header(ws, h, ["Codice", "Errore", "Tipo", "Cliente", "Esposti", "Segnalati", "Quota segnalata",
                       "Primo mese esposto", "Primo mese segnalato", "Mesi di ritardo", "Visto", "Netto nell'anno",
                       "Contributi nell'anno"], height=40)
        first = h + 1
        for k, t in enumerate(e.itertuples(index=False), start=first):
            put(ws, f"A{k}", t.codice, color=BLUE)
            put(ws, f"B{k}", t.titolo, color=BLUE)
            put(ws, f"C{k}", t.tipo, color=BLUE)
            put(ws, f"D{k}", t.cliente, color=BLUE)
            put(ws, f"E{k}", int(t.esposti), color=BLUE)
            put(ws, f"F{k}", int(t.segnalati), color=BLUE)
            put(ws, f"G{k}", f'=IF(E{k}=0,"",F{k}/E{k})', fmt="0%")
            put(ws, f"H{k}", date.fromisoformat(t.primo_esposto + "-01"), color=BLUE, fmt="MM/YYYY")
            if t.primo_segnalato:
                put(ws, f"I{k}", date.fromisoformat(t.primo_segnalato + "-01"), color=BLUE, fmt="MM/YYYY")
            put(ws, f"J{k}", f'=IF(I{k}="","",(YEAR(I{k})*12+MONTH(I{k}))-(YEAR(H{k})*12+MONTH(H{k})))')
            put(ws, f"K{k}", f'=IF(I{k}="","mai",IF(J{k}=0,"dal primo mese","dopo "&J{k}&" mesi"))')
            put(ws, f"L{k}", float(t.netto_anno), color=BLUE, fmt=NUM2)
            put(ws, f"M{k}", float(t.contributi_anno), color=BLUE, fmt=NUM2)
            quota = t.segnalati / t.esposti if t.esposti else None
            self.check("Anno", f"{t.codice} quota segnalata", quota, f"Anno!G{k}")
            visto = ("mai" if not t.primo_segnalato else "dal primo mese" if t.primo_segnalato == t.primo_esposto
                     else None)
            if visto:
                self.check("Anno", f"{t.codice} visto", visto, f"Anno!K{k}")
        last = first + len(e) - 1
        s = last + 2
        regola = e[e["tipo"] == "regola"]
        put(ws, f"B{s}", "Errori di regola visti dal primo mese", bold=True)
        put(ws, f"E{s}", f'=COUNTIFS(C{first}:C{last},"regola",K{first}:K{last},"dal primo mese")', bold=True)
        put(ws, f"F{s}", f'=COUNTIF(C{first}:C{last},"regola")', bold=True)
        put(ws, f"B{s + 1}", "Errori di anagrafica mai visti", bold=True)
        put(ws, f"E{s + 1}", f'=COUNTIFS(C{first}:C{last},"anagrafica",K{first}:K{last},"mai")', bold=True)
        put(ws, f"F{s + 1}", f'=COUNTIF(C{first}:C{last},"anagrafica")', bold=True)
        self.check("Anno", "errori di regola visti dal primo mese",
                   int((regola["primo_segnalato"] == regola["primo_esposto"]).sum()), f"Anno!E{s}")
        self.check("Anno", "errori di anagrafica mai visti",
                   int(((e["tipo"] == "anagrafica") & (e["primo_segnalato"] == "")).sum()), f"Anno!E{s + 1}")
        put(ws, f"B{s + 3}", "Un errore nella regola si vede dal primo mese e ogni mese: i controlli la ricalcolano. "
            "Un errore nell'anagrafica fin dall'assunzione non si vede mai; cambiato a metà anno, C10 lo vede una "
            "volta sola. Esposti: i cedolini che l'errore cambia rispetto all'anno pulito, mensilità aggiuntive "
            "comprese.", italic=True, color=MUTED, wrap=True)
        ws.merge_cells(f"B{s + 3}:M{s + 4}")
        ws.freeze_panes = "A6"

    # ---- Il ponte: trasparenza retributiva e costo del lavoro (ponte.py) -----------------------------------------
    def ponte(self, ws) -> None:
        import ponte as P
        po = self.po
        e = po["estratto"]
        title(ws, "Il ponte: dai cedolini dell'anno alla trasparenza retributiva e al costo del lavoro",
              "Dati di src/ponte.py (sezione 6 del rapporto). L'estratto è quello che legge il kit della trasparenza.")
        widths(ws, {"A": 12, "B": 26, "C": 12, "D": 14, "E": 14, "F": 14, "G": 3, "H": 12, "I": 10, "J": 12,
                    "K": 14, "L": 14, "M": 14})
        put(ws, "A4", "Costo del lavoro: IVS di datore e dipendente", bold=True, size=11)
        put(ws, "A5", "Datore (workforce-cost-model)")
        put(ws, "D5", po["wcm"]["IT_IVS"], color=BLUE, fmt="0.00%")
        put(ws, "A6", "Dipendente (Parametri)")
        put(ws, "D6", f"={self.R['aliquota']}", color=GREEN, fmt="0.00%")
        put(ws, "A7", "Fondo pensioni lavoratori dipendenti", bold=True)
        put(ws, "D7", "=D5+D6", bold=True, fmt="0.00%")
        put(ws, "E7", '=IF(ABS(D7-0.33)<1E-9,"OK","ERRORE")')
        esito_rule(ws, "E7")
        self.check("Ponte", "IVS datore + dipendente", po["ivs"]["somma"], "Ponte!D7")
        put(ws, "A9", "TFR: dodici quote mensili contro la quota annua del modello di costo, a retribuzione costante",
            bold=True, size=11)
        header(ws, 10, ["CCNL", "", "Mensilità", "Mensile", "12 quote mensili", "Retribuzione annua / 13,5",
                        "", "Differenza"])
        for k, (kc, mensile) in enumerate((("terziario", 1781.68), ("metalmeccanico", 2100.0), ("turismo", 1650.5),
                                           ("logistica", 1900.0)), start=11):
            m = R.regola(kc)["mensilita"]
            put(ws, f"A{k}", kc, color=BLUE)
            put(ws, f"C{k}", m, color=BLUE)
            put(ws, f"D{k}", mensile, color=BLUE, fmt=NUM2)
            put(ws, f"E{k}", f"=12*ROUND(D{k}*C{k}/{po['wcm']['TFR_DIVISOR']}/12,2)", fmt=NUM2)
            put(ws, f"F{k}", f"=D{k}*C{k}/{po['wcm']['TFR_DIVISOR']}", fmt=NUM2)
            put(ws, f"H{k}", f"=ROUND(E{k}-F{k},2)", fmt=NUM2)
            self.check("Ponte", f"TFR {kc}, 12 quote mensili", 12 * R.quota_tfr(mensile, 0.0, kc), f"Ponte!E{k}")
        # l'estratto per il kit e gli indicatori dell'articolo 9 per cliente
        put(ws, "A17", "Trasparenza retributiva: divari medi per cliente sull'estratto (articolo 9, elementi a)",
            bold=True, size=11)
        header(ws, 18, ["Cliente", "", "Dipendenti", "Paga oraria donne", "Paga oraria uomini", "Divario orario", "",
                        "Annua donne", "", "Annua uomini", "Divario annuo"])
        ind = po["indicatori"].set_index("country")
        clienti = list(ind.index)
        top = 18 + len(clienti) + 4
        n = len(e)
        X = lambda c: f"Ponte!${c}${top + 1}:${c}${top + n}"
        for k, c in enumerate(clienti, start=19):
            put(ws, f"A{k}", c, color=BLUE)
            put(ws, f"C{k}", f'=COUNTIF({X("B")},A{k})')
            put(ws, f"D{k}", f'=AVERAGEIFS({X("H")},{X("B")},A{k},{X("C")},"F")', fmt="0.0000")
            put(ws, f"E{k}", f'=AVERAGEIFS({X("H")},{X("B")},A{k},{X("C")},"M")', fmt="0.0000")
            put(ws, f"F{k}", f"=(E{k}-D{k})/E{k}", fmt="0.0%")
            put(ws, f"H{k}", f'=AVERAGEIFS({X("G")},{X("B")},A{k},{X("C")},"F")', fmt=NUM2)
            put(ws, f"J{k}", f'=AVERAGEIFS({X("G")},{X("B")},A{k},{X("C")},"M")', fmt=NUM2)
            put(ws, f"K{k}", f"=(J{k}-H{k})/J{k}", fmt="0.0%")
            self.check("Ponte", f"cliente {c} divario orario medio", float(ind.loc[c, "a_mean_gap_hourly"]),
                       f"Ponte!F{k}")
            self.check("Ponte", f"cliente {c} divario annuo medio", float(ind.loc[c, "a_mean_gap_annual"]),
                       f"Ponte!K{k}")
        put(ws, f"A{top - 1}", f"L'estratto: {n} dipendenti, retribuzione pagata nel 2026 e ore del periodo "
            f"(data/ponte/estratto_ptk.csv). Il codice del kit, al commit {P.PTK_COMMIT}, dà gli stessi divari.",
            italic=True, color=MUTED)
        header(ws, top, ["Matricola", "Cliente", "Sesso", "Categoria", "Ore settimanali medie", "Retribuzione di base",
                         "Retribuzione totale", "Paga oraria"])
        for k, t in enumerate(e.itertuples(index=False), start=top + 1):
            put(ws, f"A{k}", t.worker_id, color=BLUE)
            put(ws, f"B{k}", t.country, color=BLUE)
            put(ws, f"C{k}", t.gender, color=BLUE)
            put(ws, f"D{k}", t.role, color=BLUE)
            put(ws, f"E{k}", float(t.weekly_hours), color=BLUE, fmt=NUM4)
            put(ws, f"F{k}", float(t.base_pay), color=BLUE, fmt=NUM2)
            put(ws, f"G{k}", float(t.payroll_total), color=BLUE, fmt=NUM2)
            put(ws, f"H{k}", f"=G{k}/(E{k}*{P.SETTIMANE})", fmt="0.0000")       # come il kit: ore x 52
        ws.freeze_panes = "A4"

    # ---- Le fonti al mese chiuso (fonti.py) ------------------------------------------------------------------------
    def scadenze(self, ws) -> None:
        import fonti
        title(ws, f"Le fonti al mese chiuso, {fonti.nome_mese(fonti.ULTIMO_MESE_CHIUSO)}",
              "Fino a quando vale ogni parametro con una data. Con il mese dei Parametri oltre la scadenza, il "
              "parametro va riletto prima di usare il foglio.")
        widths(ws, {"A": 56, "B": 9, "C": 14, "D": 14, "E": 14, "F": 12, "G": 60})
        header(ws, 4, ["Parametro", "Fonte", "Dal", "Vale fino a", "Letto alla fonte", "Stato", "Il prossimo valore"])
        mese = date.fromisoformat(C.MESE + "-01")
        for k, x in enumerate(fonti.scadenze(), start=5):
            put(ws, f"A{k}", x.parametro, color=BLUE)
            put(ws, f"B{k}", x.fonte, color=BLUE)
            put(ws, f"C{k}", date.fromisoformat(x.dal + "-01"), color=BLUE, fmt="MM/YYYY")
            if x.al != fonti.RINNOVO:
                put(ws, f"D{k}", date.fromisoformat(x.al + "-01"), color=BLUE, fmt="MM/YYYY")
            else:
                put(ws, f"D{k}", "fino al rinnovo", color=BLUE)
            put(ws, f"E{k}", date.fromisoformat(x.letto), color=BLUE, fmt="DD/MM/YYYY")
            put(ws, f"F{k}", f'=IF(NOT(ISNUMBER(D{k})),"OK",IF(OR({self.R["mese"]}<C{k},{self.R["mese"]}>D{k}),'
                             f'"ERRORE","OK"))')
            put(ws, f"G{k}", x.prossima, color=BLUE)
            stato = "OK" if x.al == fonti.RINNOVO or x.dal <= C.MESE <= x.al else "ERRORE"
            self.check("Scadenze", f"{x.fonte} {x.parametro[:30]}", stato, f"Scadenze!F{k}")
        last = 4 + len(fonti.scadenze())
        esito_rule(ws, f"F5:F{last}")
        assert mese.year == 2026

    # ---- IRPEF in formula: le stesse operazioni, nello stesso ordine, delle funzioni di regole.py ----------------
    def lorda(self, x: str, periodi: int) -> str:
        R_ = self.R
        s1, s2 = (f"{R_['irp_s1']}/{periodi}", f"{R_['irp_s2']}/{periodi}") if periodi > 1 else (R_["irp_s1"], R_["irp_s2"])
        return (f"(MAX(0,MIN({x},{s1}))*{R_['irp_a1']}+MAX(0,MIN({x},{s2})-{s1})*{R_['irp_a2']}"
                f"+MAX(0,{x}-{s2})*{R_['irp_a3']})")

    def det13(self, x: str) -> str:
        R_ = self.R
        return (f"(IF({x}<={R_['det_s1']},{R_['det_base']},IF({x}<={R_['det_s2']},{R_['det_f2']}+{R_['det_f2x']}"
                f"*ROUND(({R_['det_s2']}-{x})/({R_['det_s2']}-{R_['det_s1']}),{R_['dec']}),IF({x}<={R_['det_s3']},"
                f"{R_['det_f2']}*ROUND(({R_['det_s3']}-{x})/({R_['det_s3']}-{R_['det_s2']}),{R_['dec']}),0)))"
                f"+IF(AND({x}>{R_['det_65a']},{x}<={R_['det_65b']}),{R_['det_65']},0))")

    def detc(self, x: str) -> str:
        R_ = self.R
        return (f"IF(AND({x}>{R_['cd_s1']},{x}<={R_['cd_s2']}),{R_['cd_imp']},IF(AND({x}>{R_['cd_s2']},"
                f"{x}<={R_['cd_s3']}),{R_['cd_imp']}*ROUND(({R_['cd_s3']}-{x})/({R_['cd_s3']}-{R_['cd_s2']}),"
                f"{R_['dec']}),0))")

    def pct(self, x: str) -> str:
        R_ = self.R
        return f"IF({x}<={R_['cu_f1']},{R_['cu_p1']},IF({x}<={R_['cu_f2']},{R_['cu_p2']},{R_['cu_p3']}))"

    def ti(self, x: str, lorda: str, det: str, frazione: str) -> str:
        R_ = self.R
        return (f"IF({x}<={R_['ti_s1']},IF({lorda}>{det}-{R_['ti_rid']}*{frazione},{R_['ti_imp']}*{frazione},0),"
                f"IF(AND({x}<={R_['ti_s2']},{det}>{lorda}),MIN({R_['ti_imp']}*{frazione},{det}-{lorda}),0))")

    def f24(self, ws) -> None:
        R_, rec = self.R, self.o["riconciliazione_f24"]
        title(ws, "F24 del mese: deleghe contro cedolini",
              "Ritenute IRPEF (codice tributo 1001) e contributi a carico dei dipendenti, per cliente.")
        widths(ws, {"A": 10, **{col(k): 16 for k in range(2, 10)}})
        header(ws, 4, ["Cliente", "Ritenute in F24", "Ritenute nei cedolini", "Differenza", "Contributi in F24",
                       "Contributi nei cedolini", "Differenza", "C08 Esito"])
        for i, t in enumerate(rec.itertuples(index=False), start=5):
            put(ws, f"A{i}", t.cliente, color=BLUE)
            put(ws, f"B{i}", float(t.ritenute_1001), color=BLUE, fmt=NUM2)
            put(ws, f"C{i}", f'=ROUND(SUMIFS({R_["s_irpef"]},{R_["s_cli"]},A{i}),2)', fmt=NUM2)
            put(ws, f"D{i}", f"=ROUND(B{i}-C{i},2)", fmt=NUM2)
            put(ws, f"E{i}", float(t.contributi_dipendente), color=BLUE, fmt=NUM2)
            put(ws, f"F{i}", f'=ROUND(SUMIFS({R_["s_inps"]},{R_["s_cli"]},A{i}),2)', fmt=NUM2)
            put(ws, f"G{i}", f"=ROUND(E{i}-F{i},2)", fmt=NUM2)
            put(ws, f"H{i}", f'=IF(OR(ABS(D{i})>{R_["tolleranza"]},ABS(G{i})>{R_["tolleranza"]}),"ERRORE","OK")')
            self.check("F24", f"Cliente {t.cliente} differenza ritenute", float(t.diff_ritenute), f"F24!D{i}")
            self.check("F24", f"Cliente {t.cliente} differenza contributi", float(t.diff_contributi), f"F24!G{i}")
        last = 4 + len(rec)
        esito_rule(ws, f"H5:H{last}")
        self.R.update({"f24_cli": f"F24!$A$5:$A${last}", "f24_es": f"F24!$H$5:$H${last}"})

    def novembre(self, ws) -> None:
        R_, n, m = self.R, self.o["novembre"], self.o["mese"]
        title(ws, "Novembre 2026: la nuova tranche del CCNL Terziario",
              "Si aggiorna dal foglio Mese. Chi esce prima della tranche non la riceve. Superminimo assorbibile: "
              "verificare la lettera di assunzione di ciascuno.")
        widths(ws, {"A": 12, "B": 9, "C": 9, "D": 10, "E": 12, "F": 12, "G": 12, "H": 12, "I": 12, "J": 14, "K": 14,
                    "L": 16})
        header(ws, 4, ["Matricola", "Cliente", "Livello", "Part-time", "Superminimo", "Assorbibile",
                       "Aumento mensile", "Assorbito", "Da pagare", "Nuovo tabellare", "Nuovo superminimo", "Nota"])
        tr = C.PROSSIMA_TRANCHE
        first = 5
        for i in range(first, first + RIGHE):
            g = lambda expr, i=i: f'=IF($A{i}="","",{expr})'
            for letter, src in (("A", "A"), ("B", "B"), ("C", "D"), ("D", "F"), ("E", "L"), ("F", "H")):
                fmt = NUM2 if letter == "E" else None
                put(ws, f"{letter}{i}", f'=IF(Mese!$A{i}="","",Mese!{src}{i})', color=GREEN, fmt=fmt)
            lk = lambda rng, i=i: f'INDEX({rng},MATCH(Mese!$DU{i}&"|"&C{i}&"",{R_["key"]},0))'
            # chi esce prima della tranche non la riceve; un cliente con un altro CCNL non ha la tranche a novembre
            altra = (f"INDEX({R_['rg_prossima_tranche']},MATCH(Mese!$DU{i},{R_['rg_ccnl']},0))"
                     f"<>DATE({tr.year},{tr.month},{tr.day})")
            esce = f'OR({altra},AND(Mese!$AZ{i}<>"",Mese!$AZ{i}<DATE({tr.year},{tr.month},{tr.day})))'
            put(ws, f"G{i}", g(f"IF({esce},0,ROUND(({lk(R_['min_next'])}-{lk(R_['min'])})*D{i},2))"), fmt=NUM2)
            put(ws, f"H{i}", g(f"IF(F{i},MIN(E{i},G{i}),0)"), fmt=NUM2)
            put(ws, f"I{i}", g(f"ROUND(G{i}-H{i},2)"), fmt=NUM2)
            put(ws, f"J{i}", g(f'IF({esce},"",ROUND({lk(R_["min_next"])}*D{i},2))'), fmt=NUM2)
            put(ws, f"K{i}", g(f"ROUND(E{i}-H{i},2)"), fmt=NUM2)
            put(ws, f"L{i}", g(f'IF({altra},"altro CCNL",IF({esce},"esce prima",""))'))
        per_matricola = n.set_index("matricola")
        for i, matricola in enumerate(m["matricola"], start=first):
            if matricola not in per_matricola.index:            # esce prima o ha un altro CCNL: niente aumento
                self.check("Novembre 2026", f"{matricola} aumento", 0.0, f"'Novembre 2026'!G{i}")
            elif (i - first) % 5 == 0:
                t = per_matricola.loc[matricola]
                for letter, name in (("G", "aumento"), ("H", "assorbito"), ("I", "da_pagare"), ("J", "nuovo_tabellare")):
                    self.check("Novembre 2026", f"{matricola} {name}", float(t[name]), f"'Novembre 2026'!{letter}{i}")
        last = first + RIGHE - 1
        N = lambda letter: f"'Novembre 2026'!${letter}${first}:${letter}${last}"
        self.R.update({"n_cli": N("B"), "n_aum": N("G"), "n_ass": N("H"), "n_pag": N("I")})
        ws.freeze_panes = "B5"

    def riepilogo(self, ws) -> None:
        R_, o = self.R, self.o
        title(ws, "Riepilogo del mese", "Errori per controllo e cliente, e il costo della tranche di novembre.")
        clienti = list(C.CLIENTI)
        widths(ws, {"A": 8, "B": 40, **{col(k): 13 for k in range(3, 4 + len(clienti))}})
        header(ws, 4, ["Codice", "Controllo", *[f"Cliente {c}" for c in clienti], "Totale"])
        an = o["anomalie"]
        r = 5
        for codice, (voce, _desc, _) in controlli.CONTROLLI.items():
            put(ws, f"A{r}", codice, bold=True)
            put(ws, f"B{r}", voce)
            for j, c in enumerate(clienti):
                letter = col(3 + j)
                if codice == "C08":
                    f = f'=COUNTIFS({R_["f24_cli"]},"{c}",{R_["f24_es"]},"ERRORE")'
                else:
                    f = f'=COUNTIFS({R_["s_cli"]},"{c}",{R_["s_" + codice]},"ERRORE")'
                put(ws, f"{letter}{r}", f)
                self.check("Riepilogo", f"{codice} cliente {c}", int(((an["controllo"] == codice) & (an["cliente"] == c)).sum()),
                           f"Riepilogo!{letter}{r}")
            put(ws, f"{col(3 + len(clienti))}{r}", f"=SUM(C{r}:{col(2 + len(clienti))}{r})", bold=True)
            r += 1
        put(ws, f"B{r}", "Segnalazioni", bold=True)
        for j in range(len(clienti) + 1):
            letter = col(3 + j)
            put(ws, f"{letter}{r}", f"=SUM({letter}5:{letter}{r - 1})", bold=True)
        self.check("Riepilogo", "Segnalazioni totali", len(an), f"Riepilogo!{col(3 + len(clienti))}{r}")
        for k in range(len(clienti) + 1):
            ws.conditional_formatting.add(f"{col(3 + k)}5:{col(3 + k)}{r - 1}",
                                          CellIsRule(operator="greaterThan", formula=["0"], fill=RED_FILL))
        r += 3
        put(ws, f"A{r}", "Tranche del 1° novembre 2026, al mese", bold=True, size=11)
        r += 1
        header(ws, r, ["", "Voce", *[f"Cliente {c}" for c in clienti], "Totale"], height=20)
        rn = o["riepilogo_novembre"].set_index("cliente")
        for label, key, f in (("Aumento dei minimi", "aumento", R_["n_aum"]), ("Assorbito dai superminimi", "assorbito", R_["n_ass"]),
                              ("Da pagare in più ogni mese", "da_pagare", R_["n_pag"])):
            r += 1
            put(ws, f"B{r}", label, bold=key == "da_pagare")
            for j, c in enumerate(clienti):
                letter = col(3 + j)
                put(ws, f"{letter}{r}", f'=SUMIFS({f},{R_["n_cli"]},"{c}")', fmt=EUR, bold=key == "da_pagare")
                self.check("Riepilogo", f"Novembre {key} cliente {c}",
                           float(rn.loc[c, key]) if c in rn.index else 0.0, f"Riepilogo!{letter}{r}")
            put(ws, f"{col(3 + len(clienti))}{r}", f"=SUM(C{r}:{col(2 + len(clienti))}{r})", fmt=EUR, bold=True)
        r += 1
        mens = C.CCNL[R.T]["mensilita"]
        put(ws, f"B{r}", f"Costo annuo lordo ({mens} mensilità del Terziario)", bold=True)
        for j in range(len(clienti) + 1):
            letter = col(3 + j)
            put(ws, f"{letter}{r}", f"={letter}{r - 1}*INDEX({R_['rg_mensilita']},MATCH(\"{R.T}\",{R_['rg_ccnl']},0))",
                fmt=EUR, bold=True)
        put(ws, f"B{r + 1}", "Lordo dipendente, senza contributi a carico dell'azienda.", color=MUTED, italic=True)

    def riconciliazione(self, ws) -> None:
        title(ws, "Riconciliazione: formule del foglio contro Python",
              "La colonna D è scritta da src/build_foglio.py con i risultati di pandas; la colonna E è la formula.")
        widths(ws, {"A": 16, "B": 52, "C": 3, "D": 18, "E": 18, "F": 14, "G": 8})
        header(ws, 6, ["Foglio", "Voce", "", "Python", "Foglio", "Differenza", "Uguale"])
        first, last = 7, 6 + len(self.checks)
        put(ws, "B3", (f'=IF(COUNTIF(G{first}:G{last},"No")=0,"Tutti i "&COUNTA(B{first}:B{last})&" controlli tornano",'
                       f'COUNTIF(G{first}:G{last},"No")&" controlli su "&COUNTA(B{first}:B{last})&" non tornano")'),
            bold=True, size=12)
        for r, (area, item, value, ref) in enumerate(self.checks, start=first):
            put(ws, f"A{r}", area)
            put(ws, f"B{r}", item)
            fmt = "0.000000" if isinstance(value, float) else None
            put(ws, f"D{r}", value, color=BLUE, fmt=fmt)
            put(ws, f"E{r}", f"={ref}", color=GREEN, fmt=fmt)
            put(ws, f"F{r}", f'=IF(AND(ISNUMBER(D{r}),ISNUMBER(E{r})),E{r}-D{r},"")', fmt="0.0E+00")
            put(ws, f"G{r}", (f'=IF(AND(D{r}="",E{r}=""),"Sì",IF(AND(ISNUMBER(D{r}),ISNUMBER(E{r})),'
                              f'IF(ABS(E{r}-D{r})<=1E-9*MAX(1,ABS(D{r})),"Sì","No"),IF(D{r}=E{r},"Sì","No")))'))
        for text, fill in (("Sì", GREEN_FILL), ("No", RED_FILL)):
            ws.conditional_formatting.add(f"G{first}:G{last}", CellIsRule(operator="equal", formula=[f'"{text}"'], fill=fill))
        ws.freeze_panes = "A7"
        self.recon = "Riconciliazione!B3"

    def leggimi(self, ws, names) -> None:
        widths(ws, {"A": 3, "B": 22, "C": 100})
        put(ws, "B2", "Controlli cedolini", bold=True, size=18)
        put(ws, "B3", "Ventitré controlli sui cedolini del mese, prima dell'invio al cliente: Terziario, Metalmeccanico, "
            "Turismo e Logistica",
            color=MUTED, size=12)
        put(ws, "B5", "Come si usa", bold=True, size=11)
        for i, text in enumerate([
            f"1. Imposta il mese nei Parametri. Incolla i cedolini del mese nel foglio Mese (colonne A-W, più i ratei di tredicesima e quattordicesima in AU-AV, le voci di chi cessa in AZ-BE e assenze, permessi e TFR liquidato in BQ-CF, IRPEF in CY-DE, retribuzione tolta per l'assenza e integrazione in DS-DT, indennità sostitutiva del preavviso in ED, fino a {RIGHE} righe) e quelli del mese prima nel foglio Mese precedente.",
            "2. Incolla gli importi delle deleghe F24 nel foglio F24 (colonne B ed E).",
            "3. Controlla i parametri gialli nel foglio Parametri: il CCNL di ogni cliente; la media dei dipendenti nel semestre decide CIGS e FIS; la prima fascia pensionabile cambia ogni anno.",
            "4. Leggi il Riepilogo e filtra il foglio Mese sulla colonna Errori maggiore di zero.",
        ], start=6):
            put(ws, f"C{i}", text)
        put(ws, "B11", "I controlli", bold=True, size=11)
        for i, (codice, (voce, desc, prio)) in enumerate(controlli.CONTROLLI.items(), start=12):
            put(ws, f"B{i}", f"{codice} {voce}")
            put(ws, f"C{i}", f"{desc}. Priorità {prio}.")
        r = 12 + len(controlli.CONTROLLI) + 1
        put(ws, f"B{r}", "Fogli", bold=True, size=11)
        purpose = {
            "Riepilogo": "Errori per controllo e cliente; costo della tranche di novembre.",
            "Mese": "I cedolini del mese con valori attesi ed esiti, riga per riga.",
            "Mese precedente": "Netto, residui di ferie e permessi, retribuzione e anagrafica del mese prima (C05, C07, C10, C15-C18).",
            "F24": "Deleghe contro somma dei cedolini, per cliente.",
            "Novembre 2026": "Aumento dei minimi dal 1° novembre per dipendente, con l'assorbimento del superminimo.",
            "Anno": "Un anno intero, gennaio-dicembre 2026: segnalazioni per mese e i nove errori di configurazione, con "
                    "quanti cedolini cambiano e quando i controlli li vedono.",
            "Ponte": "IVS e TFR contro il modello del costo del lavoro; l'estratto per il kit della trasparenza "
                     "retributiva e i divari medi per cliente.",
            "Scadenze": "Fino a quando vale ogni parametro con una data, contro il mese dei Parametri.",
            "CCNL": "Minimi, scatti, preavviso e regole dei quattro CCNL, e le tabelle come sono nei file.",
            "Parametri": "Aliquote INPS e posizioni dei clienti, divisori, ferie e permessi, malattia e maternità, indici ISTAT per il TFR, soglie.",
            "Codice fiscale": "Valori per il carattere di controllo.",
            "Riconciliazione": "Ogni formula confrontata con Python.",
        }
        for i, n in enumerate(names[1:], start=r + 1):
            cell = put(ws, f"B{i}", n, color="1F5FA8")
            cell.hyperlink = Hyperlink(ref=cell.coordinate, location=f"'{n}'!A1")
            put(ws, f"C{i}", purpose[n])
        r = r + len(names) + 1
        put(ws, f"B{r}", "Verifica", bold=True, size=11)
        put(ws, f"C{r}", f"={self.recon}", color=GREEN, bold=True)
        put(ws, f"B{r + 2}", "Dati", bold=True, size=11)
        put(ws, f"C{r + 2}", f"Sintetici: sei clienti e {len(self.o['mese'])} dipendenti inventati, con errori inseriti apposta. "
                             "Minimi, aliquote, tassi, indici e IRPEF 2026 sono reali (fonti in docs/fonti.md).",
            wrap=True)
        ws.row_dimensions[r + 2].height = 28
        put(ws, f"B{r + 3}", "Limiti", bold=True, size=11)
        put(ws, f"C{r + 3}", "Non trova un errore coerente: un livello sbagliato in anagrafica dà un cedolino che torna. "
                             "Non è consulenza del lavoro.", wrap=True)
        ws.row_dimensions[r + 3].height = 28
        put(ws, f"B{r + 5}", "Domenico Perroni", color=MUTED)
        cell = put(ws, f"C{r + 5}", REPO, color="1F5FA8")
        cell.hyperlink = REPO


def build(o: dict | None = None, path: Path = OUTPUT, an: dict | None = None, po: dict | None = None) -> Foglio:
    import anno
    import ponte
    o = controlli.run() if o is None else o
    f = Foglio(o, anno.run() if an is None else an, ponte.run() if po is None else po)
    f.build(path)
    return f


def main() -> None:
    f = build()
    print(f"foglio: {len(f.checks)} confronti con Python -> {OUTPUT.relative_to(C.ROOT)}")


if __name__ == "__main__":
    main()
