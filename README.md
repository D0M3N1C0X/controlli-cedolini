<a href="https://d0m3n1c0x.github.io/controlli-cedolini/strumento/?lang=en"><img src="site-assets/cover.svg" alt="Catch payslip errors before payday. 69 planted errors in 182 payslips and their tax forms: all found, no false alarms." width="100%"></a>

<p align="center">
  <a href="https://d0m3n1c0x.github.io/controlli-cedolini/strumento/?lang=en"><b>Try the browser tool</b></a> ·
  <a href="https://d0m3n1c0x.github.io/controlli-cedolini/">Read the September report</a> ·
  <a href="https://github.com/D0M3N1C0X/controlli-cedolini/raw/main/deliverables/foglio_controllo_cedolini.xlsx">Download the checking sheet</a>
</p>

<p align="center">
  <a href="https://github.com/D0M3N1C0X/controlli-cedolini/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/D0M3N1C0X/controlli-cedolini/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Python 3.12+" src="https://img.shields.io/badge/python-3.12%2B-0071e3">
  <img alt="Four CCNLs: retail and services, engineering, hospitality, logistics" src="https://img.shields.io/badge/CCNL-Terziario%20·%20Metalmeccanico%20·%20Turismo%20·%20Logistica-5e5ce6">
  <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-6e6e73">
</p>

<p align="center"><sub>Part of <b>Velatura</b>, the fictional company this portfolio's HR projects share: its payroll service in Milan checks these payslips for the group's clients (<a href="https://github.com/D0M3N1C0X/hr-people-analytics/tree/main/data#org---the-organisation-the-portfolio-shares">the register</a>). <a href="https://d0m3n1c0x.github.io/cases/one-organisation.html">Read them as one story</a>.</sub></p>

<!-- portfolio-status:start · generated from d0m3n1c0x.github.io/map/portfolio.json by tools/map.py; edit there, not here -->
> **Status: prototype.** The rules are read at the source and dated, and every planted error is found. It has not been tried on real payslips or reviewed by a payroll consultant. Last checked: 21 December 2026.
<!-- portfolio-status:end -->

## Why this matters

An Italian payroll provider sends hundreds of payslips a month to its clients, and every mistake the client finds
first costs money and trust: a minimum still at last year's rate, a seniority step not applied, social security on the
wrong base, income tax withheld with last year's table, a sick employee's top-up forgotten. These **twenty-three checks
run before the payslips go out**. Each one **recomputes the item from the rules of the client's collective agreement**
(four CCNLs: Terziario for retail and services, Metalmeccanico for engineering industry, Turismo for bars and
restaurants, Logistica for freight and forwarding), INPS and the 2026 income tax law, or compares it with last month
and with the F24 tax payment, so it does not depend on how the payroll software calculated it.

> **Synthetic data, real rules.** The provider is Velatura's payroll service in Milan, run by Velatura Italia S.r.l.
> for clients of the group: six of them, one per agreement and three on the Terziario, and 182 invented
> employees, with errors planted on purpose; minimums (rebuilt to the cent from the signatories' own tables),
> seniority steps, 13th and 14th month rules, holidays, leave hours, notice, sick pay and the employer's top-up of each
> agreement, read in the texts the signatories publish or filed at CNEL; INPS rates by position, sick and maternity pay from INPS circulars; severance
> revaluation from ISTAT's indices, recomputed to the sixth decimal; income tax with the 2026 brackets, credits,
> tax-wedge measures and the adjustment at leaving, read in the official texts. Every source is in
> [docs/fonti.md](docs/fonti.md), read between 6 October and 3 December 2026. **Not a certification, and not legal advice.** The report, the catalogue
> and the runbook are in Italian, the language of Italian payroll; the browser tool switches between Italian and
> English.

## What it finds, on September 2026

| | |
|---|---|
| **69 flags on 182 payslips and 6 F24 payments**, 51 high priority. Each with the expected value, the value found and what to do. | **10 employees below the minimum:** basic pay stuck at the previous tranche of their agreement, or without the logistics equalisation element (EPA). €305.24 a month in all, plus arrears. |
| **Five contributions withheld at the wrong rate:** CIGS and the FIS share missing where the client averages more than 15 staff, CIGS taken where it averages fewer, and the extra 1% forgotten on pay above €4,685 a month. | **One F24 with €212.40 less in withholding tax** than the client's payslips add up to. |
| **Sixteen leavers in September**, with errors in the 13th and 14th month, untaken holiday, notice, pay in lieu of notice (accruals left out, or a resignation charged at the dismissal rate) and three severance payments: a coefficient from the wrong month, the 17% substitute tax not deducted, the 0.50% left in. | **Absences, with reduced pay as in a real payslip:** sick pay based on 1/26 instead of × 14/12 / 30, INPS advanced to an industrial white-collar employee who has no right to it, 50% instead of the 80% bars and restaurants get, waiting days paid when not due or not paid when due, a top-up missing or at another agreement's rate, maternity pay without the accruals. |
| **Other agreements' rules applied by mistake:** steps counted every three years where they are every two, a 15-day month counted where it takes more than 15, an extra holiday day after 10 years not accrued, the 14th month with seniority steps where it excludes them, untaken holiday at 1/26 where it is 1/22, notice of another grade. |
| **Income tax, real rules:** one payslip still taxed at the 2025 table (35% instead of 33%), one without the €1,000 tax-wedge credit, one low earner without the tax-wedge payment; two leavers' year-end adjustments wrong, with a full year's credits or none at all. | **November 2026, retail and services:** €3,861.05 a month of higher minimums for those who stay; absorbable personal supplements cover €1,443.69, leaving **€2,417.36 a month** to pay. |
| **December's tax adjustment, rerun independently for all 177 employees of the year:** 105 owe, 70 are owed. The big debts are known in January: the 39 earning over €28,000 owe €255.74 on average, because the 13th and 14th month are withheld at 23% and taxed at 33% over the year. Recoveries over €60 split into ten or eight instalments, as the law requires; nobody's December pay falls short. | **2027 changes the references:** from 1 January the rule for withholding and the adjustment (art. 23 DPR 600/1973) moves to the new consolidated act on payments, and the extra tax-wedge credit is repealed by the new income tax act. Both read on Normattiva on 3 December 2026, the replacing articles flagged as still to verify. |

## The twenty-three checks

| Code | Check | How |
|---|---|---|
| C01 | Minimum basic pay | The grade's minimum in the client's agreement × part-time share |
| C02 | Seniority steps | Steps earned since the hiring date, from the following month, × the grade's amount: ten every three years (Terziario), five every two (Metalmeccanico, Logistica), six every four (Turismo) |
| C03 | Social security (INPS) | Contribution base rounded to the euro × the position's rate: 9.19% pensions, + 0.30% CIGS above 15 staff on average in the half-year, + a third of the FIS; + 1% above €4,685 a month |
| C04 | Severance accrual (TFR) | Accrual = ordinary pay × the agreement's monthly payments (14, or 13 in engineering; the 14th without steps in hospitality) / 13.5 / 12 |
| C05 | Holiday balance | Balance = last month's balance + yearly holiday / 12 − days taken: 26 days, 22 in logistics, 24 to 30 in engineering by seniority |
| C06 | Payslip arithmetic | Gross = sum of the items; net = gross − deductions |
| C07 | Change in net pay | More than 20% against last month with no event recorded (hiring, overtime, part-time, leaving) |
| C08 | F24 reconciliation | Withholding tax (code 1001) and contributions paid = the sum of the client's payslips |
| C09 | Tax code | Check character |
| C10 | Personnel records | Grade, part-time, supplement or hiring date changed since last month with no event: the coherent error that starts with a change |
| C11 | 13th and 14th month accruals | Twelfths from January (13th) and July (14th) against the months of service: a month counts with at least 15 days, or more than 15 in engineering and logistics; in hospitality part months add up |
| C12 | 13th and 14th month paid | Monthly pay × twelfths earned / 12: in December from the accruals, on leaving up to the last day |
| C13 | Untaken holiday | On leaving, monthly pay / 26 × days left (/ 22 in logistics) |
| C14 | Notice period | Calendar days at least the agreement's minimum for grade, years of service and resignation or dismissal, when the payslip carries no pay in lieu of notice |
| C15 | INPS sick pay | Last month's pay × monthly payments / 12 / 30, at 50% for days 4-20 and 66.66% for days 21-180; 80% in bars and restaurants; none for white-collar staff in industry |
| C16 | Waiting days | The first 3 days, by the agreement's rule: in retail full for the year's first two sicknesses, then 66%, 50%, nothing from the fifth; in engineering 66% and 50% from the fourth short one; in hospitality only past 5 days |
| C17 | INPS maternity pay | 80% of the same daily pay, for each day of leave in the month |
| C18 | Leave hours (ROL and former holidays) | Balance = last month's + yearly hours / 12 × part-time − hours taken: 72 or 56 + 32 in retail, 104 in engineering and hospitality, 72 in logistics, with the new-hire ramp where the agreement has one |
| C19 | Severance pay at leaving (TFR) | Fund at 31 December + revaluation (1.5% a year + 75% of the ISTAT index rise; the month counts from the 15th) − 17% tax on it + the year's accruals − 0.50% |
| C20 | Income tax of the month (IRPEF) | 23% / 33% / 43% brackets scaled to the month, minus a twelfth of the employment credit and of the extra tax-wedge credit on the year's expected income; tax-wedge payment up to €20,000 and supplementary allowance up to €15,000 |
| C21 | Income tax adjustment at leaving | The year's tax on taxable pay since January, credits and allowance in proportion to the days worked, minus what was already withheld or paid |
| C22 | Employer's top-up | In a sickness or maternity month: on net pay in retail (net not below 75% of a normal month's net for days 4-20, 100% after) and in hospitality maternity; on gross in engineering and logistics (INPS plus top-up = full pay) |
| C23 | Pay in lieu of notice | Notice days not given × a year's pay / 12 / 30, 13th and 14th-month accruals included: paid by the employer on dismissal, withheld from the employee on resignation |

## See it run

Drop the payroll export into the page, Excel or CSV: columns are matched by name, Italian number and date formats
are read as they are, and every flag comes with what to do, ready to download in Excel or print for the client.
**The files never leave the computer.**

<p align="center"><a href="https://d0m3n1c0x.github.io/controlli-cedolini/strumento/?lang=en"><img alt="The browser tool on the example files: one square per payslip, grouped by client, red where something must be fixed before sending." src="site-assets/tool.webp" width="100%"></a></p>

## What you get

| Deliverable | For | What is in it |
|---|---|---|
| [Browser tool](https://d0m3n1c0x.github.io/controlli-cedolini/strumento/?lang=en) | the payroll team | The checks on the month's export, Excel or CSV, one row per payslip or per pay item, several clients with different agreements in one file. An incomplete export still runs: the page lists which checks were not done and why. Each flag can be closed with a note, kept in the browser and found again next time; a correction request to paste into an email, Excel, print. Works offline and on a phone; Italian and English. |
| [`foglio_controllo_cedolini.xlsx`](deliverables/foglio_controllo_cedolini.xlsx) | whoever runs payroll without code | Paste this month's and last month's payslips (up to 250 rows, formulas ready) and the F24: OK or ERRORE row by row, a summary per client, the November tranche, editable settings; and three sheets that carry the analysis in live formulas: the whole year with the nine configuration errors, the bridge to the pay-transparency kit and the cost model (pay gaps per client from the extract), and how long each dated source holds. Opens in Excel, LibreOffice and Google Sheets. |
| [Report](https://d0m3n1c0x.github.io/controlli-cedolini/) | the team lead | The flags with what to do, the F24, the November tranche and how far the checks can be trusted (in Italian). |
| [Catalogue of checks](docs/catalogo-controlli.md) · [runbook](docs/guida-operativa.md) · [English runbook](docs/en/operating-guide.md) | the payroll team | One card per check (rule, source, sheet formula, a real example, causes, limits) and the procedure: who does what, triage, release criteria, and December's adjustment calendar. |
| [One-page brief](deliverables/brief.pdf) | the payroll manager, the client | Five decisions on one A4 page, every figure from the report (in Italian). |
| [Year-end adjustment](docs/conguaglio.md) · [English](docs/en/year-end-adjustment.md) · [`conguaglio.csv`](report/conguaglio.csv) | the payroll team | December's adjustment per employee: tax to withhold or refund, tax-wedge and integrative payment, instalments, insufficient pay, and the cause in one line. |
| [Templates](templates/) | the payroll team, employees | Data request, adjustment notice, year-end close checklist, insufficient-pay election: Italian first, then English. |
| [Sources](docs/fonti.md) · [decisions](docs/decisioni.md) · [data dictionary](docs/dizionario-dati.md) | reviewers | The source and status of every rule, every choice of method with the alternative it replaced, every column (in Italian). |

## For the people who will use it

| You are | Start with | Then |
|---|---|---|
| A payroll operator | The [browser tool](https://d0m3n1c0x.github.io/controlli-cedolini/strumento/?lang=en) on this month's export | The [runbook](docs/guida-operativa.md) for triage, and the [catalogue](docs/catalogo-controlli.md) for what each flag means |
| A payroll team lead or reviewer | The [one-page brief](deliverables/brief.pdf) and the release criteria in the [runbook](docs/guida-operativa.md) | The [year-end close checklist](templates/it/checklist-chiusura-anno.md) before December's payslips |
| An HR or payroll manager abroad supervising Italy | The [English runbook](docs/en/operating-guide.md) and the [year-end adjustment](docs/en/year-end-adjustment.md) | The [sources](docs/fonti.md), to see what each rule rests on and until when it holds |
| A labour consultant or auditor | [fonti.md](docs/fonti.md): every rule with its text, date and status | The [decisions](docs/decisioni.md) and model choices S01-S14, which say where the method is a choice and not the law |

## How far you can trust it

- **On the planted errors:** 69 found out of 69, no false alarms, and no flag on the legitimate cases (hires in the
  month, declared overtime, a move to part-time, correct leavers in every agreement, a hospitality leaver whose part
  months add up to a twelfth, a sickness on the fifth event with no waiting days, an exempt one with them, an
  engineering sickness paid in full by the employer, maternity leaves, a high earner with the extra 1%). This shows the checks do what they claim, not that
  they would find real errors: I chose the errors.
- **On 1,100 random alterations** of a correct payslip, any item by any amount: above the one-cent tolerance, all are
  found.
- **Rules against statistics:** an anomaly detector that does not know the agreement, comparing each payslip with the
  same client's, finds 29 wrong payslips out of 65, with 15 false alarms; the rules find 65 of 65, with none.
  It only sees errors that move a ratio (contributions, severance, change in net pay, leavers), never minimums, steps,
  records, accruals, income tax, absences or leave hours.
- **The limit, narrowed by C10:** a *coherent* error passes every arithmetic check. A grade-4 employee entered at
  grade 5, with the payslip recomputed from scratch, adds up in every item and takes home €77.98 less a month. If the
  error starts with a change from last month, C10 finds it; it stays invisible only if it was wrong from the hiring
  date, where the client's documents are the check. A test keeps this limit true.
- **A whole year, and errors that stay coherent:** the employees run through January-December 2026 (2,102 monthly
  payslips and 332 separate 13th and 14th-month payslips, with every pay rise in the month it takes effect, steps
  coming due, three promotions and a move to part-time) with no flag at all. Then nine configuration errors of the
  payroll software, each recomputed downstream so every total still adds up: the 6 rule errors (an agreement's June
  rise not loaded, a missing redundancy-fund rate, 13 monthly payments instead of 14, last year's tax bands, a step
  paid a month early, 22 days' holiday instead of 26) are all flagged from their first month and every month after.
  Of the 3 master-data errors, a wrong grade from the hiring date is never flagged; a part-time or a top-up changed
  without a letter is flagged once, by C10, in the month it changes, and never again
  ([report, section 5](report/rapporto.md#5-un-anno-intero-e-gli-errori-di-configurazione)).
- **The same payslips feed the other two tools:** every payslip item is mapped once to what the EU Pay
  Transparency Directive counts as pay (fixed and continuing, variable, or excluded), and the year becomes an extract
  in the format of [pay-transparency-readiness-kit](https://github.com/D0M3N1C0X/pay-transparency-readiness-kit).
  The kit's own code, at a pinned commit, recomputes the Article 9 gaps on it in CI and gets the same figures for all
  6 clients. Against [workforce-cost-model](https://github.com/D0M3N1C0X/workforce-cost-model), vendored at a pinned
  checksum: the employer's 23.81% and the employee's 9.19% make the 33% pension rate, and twelve monthly severance
  accruals match its annual pay / 13.5 to the cent when pay is constant
  ([report, section 6](report/rapporto.md#6-il-ponte-con-la-trasparenza-retributiva-e-il-costo-del-lavoro)).
- **Three engines, one answer:** the sheet is checked against Python on 1,789 values and recalculated with
  LibreOffice in CI; the browser tool is checked against Python on 4,889 values, including a whole year month by month, half-cent alterations of
  absences, top-ups, severance and income tax, and Italian file formats. The sheet's reconciliation uses [excel-twin](https://github.com/D0M3N1C0X/excel-twin).

## The judgement calls

- **Recompute, do not compare only.** Last month's payslip hides an error that repeats every month; the rules do not.
- **One cent of tolerance** on every amount, because payroll software rounds differently at the cent.
- **Minimums rebuilt from the primary source**, the employers' association's note of 29 March 2024, after the
  secondary sources turned out to miss a €260.76 element for managers (Quadri) and to be off by a cent or two elsewhere.
- **Optional columns stay optional:** without the accrual or leaving columns, those checks do not apply and the
  others still run.
- **A change in net pay is a question, not an error:** C07 sends the team to the client for the event behind it.
- **One agreement per client:** the rules that differ between agreements live in one table; INPS, severance and
  income tax are written once for all four.
- **Absence months as in a real payslip:** the absent days' pay comes off in calendar days, INPS pay, waiting days
  and the employer's top-up go in; INPS pay stays out of the contribution base, as the law says.
- **A top-up below the agreement is flagged, more is not:** on net pay the agreement fixes a result, not a method, so
  C22 checks that the month's net does not fall short of the guaranteed share of a normal month's net.
- **The year's income is estimated from the month:** monthly pay × 14 decides credits and tax-wedge measures, and the
  credits count for a twelfth; software that estimates from the year to date withholds differently month by month,
  and the year-end adjustment evens it out.
- **The INPS position is the client's:** the half-year average decides CIGS and FIS, today's headcount the leave
  hours; one client sits under 15 on average and over 15 today, and is checked as such.

The full list is in [docs/decisioni.md](docs/decisioni.md).

## Limits

- **Four agreements, white-collar staff:** blue-collar workers and drivers have other sick-pay bases and notice rules
  and are not in the sample; maternity top-ups are checked only where the text was read (retail, hospitality); long
  sicknesses past the first period (122 days in engineering, 3 months in logistics) need a manual recount. The
  December year-end adjustment, regional and municipal add-on taxes, family credits, and the contributions and
  separate taxation of severance and of pay in lieu of notice are not checked; pay in lieu of notice is checked on
  ordinary pay, without commissions or bonuses averaged over three years. Income tax is checked in ordinary months and at leaving.
- **Social security:** the FIS reduction for small employers, bilateral funds other than the FIS and contribution
  reliefs are not modelled.
- **Sources, at the closed month (October 2026):** every dated parameter says how long it holds, and a test stops the
  pipeline if one does not cover the month checked. Income tax bands, credits, the tax wedge and the INPS pension
  band hold until December 2026 and must be reread in January 2027; the ISTAT index for severance revaluation runs to
  October 2026.
- **Sources:** the Terziario rules on steps, accruals, notice, sickness, maternity and leave come from the union's
  summary of the 2011 renewal; the employers' note on the 2024 renewal shows those articles did not change then, but
  the 2015 renewal was not reread. Check against the current text before real use.

<details>
<summary><b>For engineers: how to run it, what is inside</b></summary>

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python src/run_all.py            # about 30 seconds
pip install -r requirements-dev.txt
pytest                           # includes the sheet calculated in pure Python against pandas
ruff check .
node tests/js/check_controlli.mjs   # the browser tool against Python
node tests/js/check_pagina.mjs      # the page in Chromium (needs Playwright)
```

```
├── data/
│   ├── ccnl_*.csv           minimums by tranche and seniority steps of the four CCNLs, with sources
│   ├── cedolini.csv         August and September 2026, synthetic
│   ├── f24.csv              September's tax payments by client
│   └── errori_inseriti.csv  what was planted on purpose, to measure the checks
├── src/
│   ├── config.py            parameters and thresholds
│   ├── regole.py            the agreements' rules, written once
│   ├── controlli.py         the twenty-three checks, the November tranche, the evaluation
│   ├── robustezza.py        random alterations and the coherent error
│   ├── anno.py              a whole year and nine configuration errors
│   ├── ponte.py             towards the pay-transparency kit and the cost model
│   ├── statistica.py        rules against a statistical detector
│   ├── fonti.py             how long each dated parameter holds
│   ├── build_foglio.py      the spreadsheet and its formulas
│   ├── build_rapporto.py    the report
│   ├── build_catalogo.py    the catalogue of checks, from the rules and the sheet
│   ├── genera.py            the synthetic data
│   └── run_all.py           everything in one command
├── deliverables/            the spreadsheet and the one-page brief
├── report/                  report, HTML page, flags
├── docs/
│   ├── architecture.md      how the three versions stay equal, how to add a check
│   ├── roadmap.md           what comes next
│   ├── en/                  the runbook and the year-end adjustment in English
│   ├── catalogo-controlli.md  one card per check, generated from the code (Italian)
│   ├── guida-operativa.md   the payroll team's monthly procedure (Italian)
│   ├── fonti.md             source and status of every rule, corrections (Italian)
│   ├── decisioni.md         the choices of method and the alternatives dropped (Italian)
│   └── dizionario-dati.md   every column of the data (Italian)
├── tools/ptk_indicatori.py  the pay-transparency kit's code on the Italian extract (in CI)
└── tests/
```

</details>

<!-- portfolio-map:start · generated from d0m3n1c0x.github.io/map/portfolio.json by tools/map.py; edit there, not here -->
## Part of one system

<a href="https://d0m3n1c0x.github.io/map/#map-controlli-cedolini"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://d0m3n1c0x.github.io/map/img/controlli-cedolini-dark.svg">
  <img alt="Map of the portfolio with controlli-cedolini highlighted: takes from workforce-cost-model, excel-twin; gives to pay-transparency-readiness-kit, equal-value-pay-ranges." src="https://d0m3n1c0x.github.io/map/img/controlli-cedolini-light.svg" width="100%">
</picture></a>

**On its own:** Pre-release checks on Italian payslips under four CCNLs, leavers included, in Python, a live-formula sheet and a browser tool that agree.
**In the system:** Velatura's payroll service in Milan, checking its clients' payslips: its year of payslips becomes an extract the kit's own code reads, and its contributions are checked against the cost model's rules.

| | |
|---|---|
| **Takes from** | [workforce-cost-model](https://github.com/D0M3N1C0X/workforce-cost-model) (employer cost rules) · [excel-twin](https://github.com/D0M3N1C0X/excel-twin) (the check that every Excel figure matches Python) |
| **Gives to** | [pay-transparency-readiness-kit](https://github.com/D0M3N1C0X/pay-transparency-readiness-kit) (Italian payroll extract) · [equal-value-pay-ranges](https://github.com/D0M3N1C0X/equal-value-pay-ranges) (CCNL minimums by level) |

[See the whole map →](https://d0m3n1c0x.github.io/map/) · every arrow checked against the code
<!-- portfolio-map:end -->

## About

Built by **Domenico Perroni**: HR advisory for the Italian market, people analytics and reward, based in Kraków.
[GitHub](https://github.com/D0M3N1C0X) · [LinkedIn](https://www.linkedin.com/in/domenico-perroni) · [Portfolio](https://d0m3n1c0x.github.io/)

MIT licensed.
