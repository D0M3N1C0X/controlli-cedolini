# Architecture: one rule, three engines

The same twenty-three checks exist three times, for three ways of working: a Python script, a spreadsheet with live
formulas, and a web page that runs only in the browser. The risk of three copies is that they drift apart. This page
explains how they stay equal, and how to change something without breaking them.

## The flow

```mermaid
flowchart LR
    T["data/ccnl_*.csv<br>minimums and steps of the four CCNLs"] --> R["src/regole.py<br>the rules, once"]
    P["src/config.py<br>parameters and thresholds"] --> R
    G["src/genera.py<br>synthetic data and recorded errors"] --> D["data/cedolini.csv<br>data/f24.csv"]
    R --> K["src/controlli.py<br>C01-C23 and the evaluation"]
    D --> K
    K --> F["src/build_foglio.py<br>spreadsheet with live formulas"]
    K --> W["src/build_web.py<br>parameters and test cases for the browser"]
    K --> B["src/build_rapporto.py<br>the month's report"]
    K --> Q["src/build_catalogo.py<br>catalogue of checks"]
    W --> J["web/controlli.js<br>the same checks in JavaScript"]
```

`python src/run_all.py` rebuilds everything, in order. Python is the reference: the other two versions are compared
with it.

## How they stay equal

| Check | Where | What it guarantees |
|---|---|---|
| Spreadsheet against Python | the Riconciliazione sheet, `src/check_workbook.py` | 1,789 values in the sheet equal Python's, with the formulas computed twice: in Python with [excel-twin](https://github.com/D0M3N1C0X/excel-twin) in the tests, with LibreOffice in CI |
| Browser against Python | `tests/js/check_controlli.mjs` | 4,889 equal values on 27 monthly runs over a year of payslips and on nine cases altered at random (sick pay, waiting days, leave hours and severance included), on the edge cases of accruals and leavers and on CSV files in the Italian format |
| Incomplete exports | `tests/js/check_incompleti.mjs` | The example data with one column missing at a time, or one unreadable value: the checks never stop, never invent a flag, and say which check was not done and why |
| The page's modules | `tests/js/check_moduli.mjs` | Exports with one row per pay item give the same flags, each client's agreement is recognised, saved work comes back and holds no amounts or tax codes |
| The page in a browser | `tests/js/check_pagina.mjs`, CI job "page" | The whole path in Chromium: example, notes found again, phone width, offline, and no request to any other site |
| Planted errors | `tests/test_controlli.py` | Every error recorded in `data/errori_inseriti.csv` is found, and no other payslip is flagged |
| README figures | `tests/test_readme.py` | Every number quoted in the README is the one the code gives today |
| Documents | `tests/test_docs.py` | Data dictionary and catalogue complete and current |
| Date and notice | `tests/test_notice.py` | The day the rules were last read, and the notice that this is not advice, on every public page |
| Reproducibility | CI, "Text outputs are unchanged" and `src/deterministic.py` | Rebuilding from scratch gives the same text files, and a spreadsheet with the same content |
| Style and types | CI, `ruff check .` | Rules in `pyproject.toml`; every function in `src/` declares what it returns |

## Adding a check

The list comes from C15-C19. For many of the steps a test fails if one is missing (catalogue, data dictionary, README,
comparison with the browser); for the spreadsheet it is the reconciliation that counts, so the item goes there too.

1. **The rule**, with its source: a function in `src/regole.py`, the parameter in `src/config.py`, the row in the
   register [fonti.md](fonti.md).
2. **The check** in `src/controlli.py`: the entry in `CONTROLLI` and in `TIPO_CONTROLLO`, the expected value in
   `attesi()`, the flag in `esegui()`.
3. **The data**: if new columns are needed, in `genera.cedolino()`; then at least one planted error, recorded at the
   end of `genera.main()` so the existing data do not change.
4. **The spreadsheet** in `src/build_foglio.py`: new columns **after the last one**, so existing formulas do not move;
   the outcome in the `Errori` column; the entry in the column map and in `R_`; the expected values in the
   reconciliation.
5. **The browser** in `web/controlli.js`: the entry in `CONTROLLI` and the same calculation; if it needs parameters,
   in `build_web.cfg()`.
6. **The texts**: `COSA_FARE` in `src/build_rapporto.py`, the English in `src/testi_en.py`, the card in
   `src/build_catalogo.py`, the columns in [dizionario-dati.md](dizionario-dati.md), the choices in
   [decisioni.md](decisioni.md).
7. **The tests**: the edge cases in Python and in JavaScript; then `python src/run_all.py`, `pytest`, the JavaScript
   check and `ruff check .`. The README test says which figures to update.

## Updating an agreement

At every renewal of a CCNL:

1. rebuild its table in `data/` from the primary source (F01 for the Terziario, F30, F33 and F38 for the others, in
   [fonti.md](fonti.md)), with the date of the tranche in a new column;
2. move `minimo`, `minimo_prec`, `minimo_prossimo` and `prossima_tranche` of the agreement in `config.CCNL`;
3. rebuild everything and let the tests say what changed.

For a new CCNL: a table in `data/`, an entry in `config.CCNL` with the rules that differ (the structure is the one the
existing four share) and the client's CCNL in `config.CLIENTI`. The spreadsheet and the browser tool read the rules
from there: if a new rule does not fit the structure, it has to be written in all three engines (D28).

## The browser tool's files

| File in `web/` | What it does |
|---|---|
| `controlli.js` | The checks, equal to Python's; which columns each one needs, and why one was not done |
| `campi.js`, `voci.js` | The columns and the names payroll exports give them; exports with one row per pay item |
| `clienti.js` | Each client's agreement and headcount: proposed from the file, remembered once confirmed |
| `lavoro.js` | The state and note of each flag, in the browser's own storage, and the file to hand them to a colleague |
| `app.js`, `lingua.js`, `stile.css` | The page, its texts in Italian and English, its look |
| `sw.js` | The copy that opens without a network; payslips never go through it |

`design/` is shared with the other tools of the portfolio. The page's security policy, in `index.html`, allows no
connection to other sites and no code written inside the page.
