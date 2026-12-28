# Changelog

What changes in each version, for the people who use the checks. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
What comes next is in [docs/roadmap.md](docs/roadmap.md).

## [Unreleased]

### Changed

- **Files are read by the same code in every HR tool** ([design/](https://github.com/D0M3N1C0X/d0m3n1c0x.github.io/tree/main/design)): figures, dates, women and men, countries. CI
  checks that the copy here is the original.

### Fixed

- Of two columns with the same name the tool kept only the last, without a word. Both are now kept, the second as `name (2)`.
- Dates with the month first (`03/31/2026`) are read when the column shows it, and so are dates with a time.
- A damaged Excel file is refused instead of being read in part.

## [3.0.1] - 2026-12-23

Only the browser tool changes: the way it reads files written by other software. Found by rewriting the example
payslips the way other exports write them and asking for the same 69 flags every time.

### Fixed

- **An empty part-time cell means full time.** It was read as a share of zero: 128 correct payslips flagged on the minimum,
  107 on seniority steps, 132 on leave hours. The same for a zero.
- **An empty cell for a zero amount no longer skips the income tax check in silence.** With the bonus cells left empty, C20
  ran on 16 payslips out of 182, C11 on 160, and the page did not say so (D46).
- A leaver whose leaving date could not be read was checked as someone who stays, which flagged correct payslips. The
  checks on that payslip are now declared as not done.
- "Dimissioni volontarie" and "Licenziamento per ..." are recognised; before, C14 and C23 were skipped in silence. Leaving
  without notice, or of an unknown type, is declared.
- An F24 without the client was compared with zero and flagged. It is now matched when there is one client, declared otherwise.
- "1234.56" in a file that uses the decimal comma was read as 123456; "1.234,56" in an Excel text cell was unreadable.
  Two-digit years, "20260901", amounts in brackets and grades in lower case are read too.
- A title above the column names, or a cover sheet before the data, no longer hides the columns.
- A CSV saved by Excel in the computer's own encoding lost its accents, and with them columns such as "Indennità di funzione".
  Tab-separated files are read too.
- A column that is there but completely empty counts as missing, instead of as zero on every payslip.

## [3.0.0] - 2026-12-23

A major version because the browser tool can now give fewer flags on the same files: a check that lacks its data is
declared as not done, instead of running on assumed values. The 23 checks, the Python results and the spreadsheet are
those of 2.3.0.

### Added

- **The browser tool works on a real month, not only on a perfect file.** Only the employee number is required: a
  missing column or an unreadable value stops only the checks that use it, and a table says on how many payslips each
  check was done and why not on the others (D41).
- **Several clients in one file,** each with its agreement, average headcount and FIS. The agreement is recognised from
  the minimums; what you confirm is remembered on the computer (D44). A correct file with six clients gave 137 flags under
  a single agreement.
- **Exports with one row per pay item:** each item is matched to a column once, then remembered (D43).
- **Working through the flags:** to fix, or fine as it is, with a note; found again next time, reopened if the amounts
  change; how many have gone since the last check; the values each check used; a correction request ready to paste. The
  work can be saved to a file for a colleague and deleted with one button (D45).
- When the file has a job category, blue-collar staff and apprentices skip the checks whose rule differs for them (D42).
- The page works offline after the first visit, and its security policy stops it from contacting any other site.

### Changed

- New look, on the portfolio's "Pay" line: one square per payslip, grouped by client, coloured by what is left to do.
- Without last month's payslips, holidays, leave hours, net pay changes and personnel records are not checked, and the
  page says so. Before, the balances were assumed to start from zero, which flagged correct payslips.
- Two clients can use the same employee number.

### Fixed

- On a slow connection, a click before the page had finished loading did nothing. The buttons now stay off until the
  rules are loaded.

## [2.3.0] - 2026-12-22

### Fixed

- **The browser tool and the spreadsheet now apply the minimums of the month being checked.** Both kept September
  2026's: on correct payslips the browser tool flagged 119 employees out of 177 in November and December 2026, after
  the Terziario's November rise, and 36 or 37 from January to May. On the same year it now raises no flag in any month,
  like the Python checks, which were already right. Outside the months a dated rule covers, the check is skipped and
  the page says so (D40). The browser tool is checked on 4,889 values (up from 3,991), a whole year included.
- The table of the next rise in the minimums follows the month and each client's agreement.

### Added

- **December's year-end adjustment** (`src/conguaglio.py`, report section 7, `report/conguaglio.csv`): C21's
  calculation rerun on 31 December for the 177 employees of the whole year. For each one, the income tax to withhold
  or refund, the tax-wedge and integrative payments to pay or recover, the instalments of recoveries above €60 (ten
  and eight), insufficient pay, and the cause in one line. 105 owe, 70 are owed; the 39 earning over €28,000 owe
  €255.74 on average.
- **Sources F43-F47, read on Normattiva on 3 December 2026:** Art. 23(3) of DPR 600/1973 as in force until 31 December
  2026 (deadline, insufficient pay, interest of 0.50% a month), the ten instalments of the tax-wedge payment
  (L. 207/2024, Art. 1(7)), the eight of the integrative payment; from 2027 the rule moves to the consolidated act on
  payments and collection, and the further credit is repealed by D.lgs. 117/2026, with the new articles marked as to
  be verified. Choices S13 and S14.
- **The runbook covers December** (a calendar from October to January, how to read the result, the employee's
  questions), with the [method](docs/conguaglio.md) and an English version of runbook and method in `docs/en/`.
- **Templates**, Italian first and then English: data request, adjustment notice, year-end close checklist,
  insufficient-pay election.
- **The one-page brief** (`deliverables/brief.pdf`): five decisions, every number from the report; a test checks that
  the PDF comes from the current HTML and fits one page.
- **Three new sheets in the spreadsheet:** Anno (the flags of the twelve months and the nine configuration errors,
  with the share flagged and the months of delay in formulas), Ponte (employer and employee pension contributions,
  severance at constant pay, the extract for the transparency kit and the mean gaps by client with AVERAGEIFS) and
  Scadenze (how long each parameter holds, against the month in Parametri). 1,789 values reconciled with Python.
- **C23 Pay in lieu of notice:** at leaving, the days missing from the agreement's notice times the year's pay / 12 /
  30, 13th and 14th month accruals included (F42, D39); paid by the employer on dismissal, withheld from the employee
  on resignation, with a minus sign. New column `indennita_preavviso`; C14 now flags short notice only when the payment
  is missing. Four new leavers, two with an error: 69 errors found out of 69, no false alarms. In the spreadsheet,
  columns ED-EF (1,741 values reconciled, up from 1,682); the browser tool checked on 3,991 values (up from 3,909).
- **A whole year, January-December 2026** (`src/anno.py`, report section 5): the employees on record from their hiring
  month to December, 2,102 monthly payslips and 332 for the 14th and 13th month, with each rise in the minimums in the
  month it takes effect, seniority steps, holidays, leave hours, overtime and four legitimate events. No flags;
  without the event on record, C10 flags all four.
- **Nine configuration errors of the payroll software**, recomputed downstream as the software would: the six rule
  errors are flagged from their first month and in every month after; of the three in personnel records, a wrong grade
  from the hiring date is seen by no check, and part-time or a supplement changed without a letter are seen by C10
  once. Results in `report/anno_errori.csv` and `report/anno_mesi.csv`.
- **The bridge to the other tools** (`src/ponte.py`, report section 6): every payslip item has its nature under the pay
  transparency Directive (fixed and continuing, variable, excluded); the year becomes an extract in the transparency
  kit's format (`data/ponte/estratto_ptk.csv`), on which the kit's own code, at the pinned commit, recomputes the same
  Article 9 gaps in CI (`tools/ptk_indicatori.py`). Gaps by category with the agreement's grades. INPS and severance
  compared with workforce-cost-model's config.py, copied at a pinned checksum.
- **Sources at the closed month, October 2026** (`src/fonti.py`, report section 9): how long every dated parameter
  holds, with its source and the day it was read; a test stops the pipeline if one does not cover the month checked or
  a month of the year.
- **A broken link on the site**: the report linked `ponte_categorie.csv`, which was never published with it.
  `tools/check_site.py` now stops a publication with a link that leads nowhere.
- **The date of the last reading and the notice** "not a certification, and not legal advice" on the README, the
  report and the browser tool, held together by `tests/test_notice.py`.

### Changed

- **ISTAT's FOI index for all of 2026, January to October,** from the table read on 25 November 2026 and copied in
  `data/source/istat_foi.csv` (August and September only, before): C19 checks the severance paid in every closed month
  of the year. The first pensionable band for 2026 reread in INPS circular 6/2026.
- **The checks hold for any month:** `controlli.esegui` and `attesi` take the payslip's month, and the expected minimum
  is that of the tranche in force in the month (`regole.colonna_in_vigore`), no longer September 2026's fixed column.
  The result for August and September 2026 does not change.
- **Changelog, security policy, architecture and roadmap are in English.** The documents payroll staff in Italy work
  from stay in Italian, with an English runbook.

## [2.2.0] - 2026-11-09

### Added

- **Three more agreements, one per client:** Metalmeccanico for engineering industry (Federmeccanica-Assistal, client
  D), Turismo for bars and restaurants (Fipe, client E), Logistica for freight and forwarding (Confetra, client F),
  with the minimum tables and the rules read in the signatories' texts and in the CNEL archive (F30-F40). For each:
  minimums, seniority steps (period and number), monthly payments, the part-month rule for accruals, a 14th month
  without steps in Turismo, holidays, leave hours, notice, daily rate, INPS sick pay and waiting days.
- **C22 Employer's top-up:** in a month of sickness or maternity, on net pay in the Terziario (the net does not fall
  below the guaranteed share of the normal net, with C03's contributions and C20's income tax) and in Turismo's
  maternity; on gross pay in the Metalmeccanico and Logistica (D33).
- Eighteen errors planted in the new clients, almost all another agreement's rules applied by mistake, and one in the
  Terziario (top-up not paid). 67 found out of 67, with no false alarms.
- Spreadsheet: a single table of the four CCNLs keyed by `ccnl|livello`, one row of rules per CCNL, each client's CCNL
  in Parametri; columns DS-EC; 1,682 values reconciled (up from 983). Browser tool: a choice of CCNL for the user's
  files and the same rules, checked on 3,909 values (up from 2,898).

### Changed

- **The month of an absence is a real payslip:** pay for the days absent is taken off in calendar days; INPS pay,
  waiting days and top-up go into gross; the contribution base leaves out INPS pay (F41, D31). Before, the allowances
  were separate items on top of full pay (D22, superseded).
- Waiting days are paid at the same daily rate as the pay taken off (monthly / days in the month).
- An industrial firm does not pay into the FIS (F31): client D's rate is pensions plus CIGS.
- November 2026's rise concerns only the Terziario clients; the other agreements have theirs in 2027.

### Fixed

- **Browser tool:** the page lacked the fields for v2.1's income tax columns (tax-wedge payment, integrative payment,
  adjustment data) and dropped them when reading the file: C20 and C21 stayed silent, and C06's expected net left out
  the tax-wedge payment. The fields are there, with v2.2's new ones, and a test checks that every column of
  `cedolini.csv` has its field. The JavaScript check did not see it because it passes the data without the page.

## [2.1.0] - 2026-11-08

### Added

- **C20 Income tax of the month:** the 2026 rules read in the official texts on Normattiva. Bands of 23%, 33%
  (L. 199/2025, 35% before) and 43% scaled to the month, the employee credit (Art. 13 TUIR), the further credit and the
  tax-wedge payment (L. 207/2024), the integrative payment (D.L. 3/2020) (F24-F28).
- **C21 Income tax adjustment at leaving:** the year's tax on taxable pay since January, credits and integrative payment
  in proportion to days worked, minus what was withheld or paid in earlier months (F29).
- Columns `bonus_cuneo` and `trattamento_integrativo` in every payslip; for leavers, the year's taxable pay, days
  worked and the sums of earlier months. Net pay adds the two tax-wedge items.
- Five planted errors: 2025's table, the further credit not applied, the tax-wedge payment not paid, two wrong
  adjustments. 49 found out of 49, with no false alarms.
- Spreadsheet: income tax parameters with their source, columns CY-DR, 983 values reconciled (up from 737). Browser
  tool: the same rules in JavaScript, checked on 2,898 values (up from 2,593).

### Changed

- Income tax in the example data is computed with the rules, no longer synthetic (D26). Choices S08-S11 say how the
  month estimates the year's income and spreads the credits.
- The employer's top-up of sickness and maternity on net pay stays out (D21, updated): it needs payslips that reduce
  pay for the days absent, planned with the next agreements.

## [2.0.0] - 2026-11-06

### Added

- **C15 INPS sick pay:** 50% from day 4 to 20 and 66.66% from day 21 to 180, on the previous month's pay × 14/12 / 30
  (INPS, circ. 94/2009). **C16 Waiting days:** the top-up of the first 3 days by number of the event in the year, with
  the agreement's exemptions. **C17 INPS maternity pay:** 80% of the same base.
- **C18 Leave hours:** reduced working time (72 or 56 hours) and former public holidays (32 hours) by twelfths, in
  proportion to part-time, with the 2- and 4-year rule for those hired after 1 March 2011.
- **C19 Severance paid:** the fund at 31 December revalued with ISTAT's FOI index (coefficient rebuilt to the sixth
  decimal, the month counts from the 15th), substitute tax of 17%, the year's accruals minus 0.50%.
- In the spreadsheet: the **Clienti** table with each client's INPS position, the FOI indices, columns BQ-CX; in the
  browser: the half-year's average headcount and today's headcount in place of the rate.
- 44 planted errors (up from 35), all found, no false alarms; 737 values reconciled in the spreadsheet, 2,593 in the
  browser.

### Changed

- **C03 INPS contributions** uses the position's rate: pensions 9.19%, CIGS 0.30% above 15 employees on average in the
  half-year, a third of the FIS, plus 1% above the first pensionable band (€4,685 a month in 2026). The single 9.19%
  rate understated the contributions of almost every example employee, and the error planted before (9.49%) was closer
  to the truth than the correct value.
- The statistical detector compares each payslip with those of the same client (D23).

### Fixed

- The agreement's sources: the Filcams summary used so far is of the 2011-2013 renewal. This is now stated in
  `docs/fonti.md`, with the articles the 2024 renewal changed according to Confcommercio's circular 16/2024.

## [1.3.1] - 2026-10-23

### Fixed

- **Spreadsheet:** the grade is looked up as text, so a grade pasted as a number no longer switches off C01, C02 and
  C14; a grade that is not in the CCNL is a C01 ERRORE, as in Python.
- **C11 and C12** count the twelfths of those who leave before the 15th in the same way (D20); **C12** no longer flags
  the 14th month paid in July (D19). The advice on what to do says whether to pay or recover, and for notice it tells
  resignation from dismissal.
- **Browser tool:** decimals are recognised from the numbers, not from the CSV separator; employee numbers read as a
  number and as text match; part-time as a percentage ("100", "50%"); months written as 01/09/2026, 202609 or
  "settembre 2026"; impossible dates refused; a warning for rows whose month cannot be read.
- A correct mid-month leaver in the example data: 580 values reconciled in the spreadsheet, 2,219 in the browser.

## [1.3.0] - 2026-10-23

### Added

- **C12, 13th and 14th month paid**: monthly pay times the twelfths earned, in December from the accruals and at
  leaving up to the leaving date (source F11).
- **C13, untaken holiday**: at leaving, 1/26 of monthly pay per day of balance (source F12).
- **C14, notice**: calendar days at least equal to the agreement's minimum for grade, years of service and who ends the
  contract (source F13).
- Six optional columns for leavers, in the script, the spreadsheet (AZ-BE) and the browser tool, which matches them by
  itself when they have common names. Five leavers in the example data, three with a planted error.
- Browser tool: Excel files (.xlsx) as well as CSV, guided column matching, results to download in Excel and print,
  Italian and English.
- [Catalogue of checks](docs/catalogo-controlli.md): one card per check, generated from code, spreadsheet and flags,
  with a test that keeps it current.
- [Runbook](docs/guida-operativa.md): the payroll team's monthly procedure, with roles and release criteria.
- [Architecture](docs/architecture.md): how the three versions stay equal, how to add a check.
- The online report counts visits with GoatCounter, without cookies; the browser tool does not.

### Changed

- C01's description also names the other elements of the minimum.
- November's rise leaves out those who leave before 1 November: in the script, the spreadsheet and the browser.
- The comparison with the statistical detector says that it flags every leaver's payslip, right or wrong.

## [1.2.0] - 2026-10-12

### Added

- **C11, 13th and 14th month accruals**: twelfths from January and from July, the hiring month counted whole if it has
  at least 15 days (source F11). Optional columns.

### Fixed

- The browser tool's template files still carried the contributions from before the INPS correction: they are now
  generated from the data.

## [1.1.0] - 2026-10-09

### Fixed

- **Minimums rebuilt from Confcommercio's circular** of 29 March 2024: Quadri lacked €260.76 of other elements; the
  cost-of-living allowance of Quadri, 1st and 2nd grade was off by 1-2 cents.
- **INPS contributions on the base rounded to the euro** (source F10, UniEmens technical document).
- Totals and differences rounded like Excel's ROUND in all three versions.

### Added

- Register of decisions and data dictionary; style, types and test coverage in CI.

## [1.0.0] - 2026-10-09

First complete version: ten checks (C01-C10), November 2026's rise in the minimums, the spreadsheet with live formulas
and the browser tool.

[3.0.1]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v3.0.1
[3.0.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v3.0.0
[2.3.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v2.3.0
[1.3.1]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v1.3.1
[1.3.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v1.3.0
[1.2.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v1.2.0
[1.1.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v1.1.0
[1.0.0]: https://github.com/D0M3N1C0X/controlli-cedolini/releases/tag/v1.0.0
