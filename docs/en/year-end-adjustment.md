# The year-end tax adjustment: method

How `src/conguaglio.py` reruns December 2026's IRPEF adjustment (*conguaglio*) for every employee of the full year,
and how to read it. The Italian original is [docs/conguaglio.md](../conguaglio.md); results are in section 7 of the
[report](../../report/rapporto.md) (Italian), detail per employee in
[report/conguaglio.csv](../../report/conguaglio.csv), rules and their status in [fonti.md](../fonti.md) (F24-F29,
F43-F47, S08-S14). Not legal or tax advice.

## Why it matters

Each month the payroll software withholds an estimate. Tax credits, the tax-wedge relief and the integrative payment
depend on the year's income, which in January it cannot know: it projects the month's taxable pay over the
contract's monthly salaries (S09) and grants credits by twelfths (S08). The thirteenth and fourteenth salaries are
withheld separately, at monthly bands with no credits (F28). In December the income is known, and the employer, as
withholding agent, settles the year (art. 23(3) DPR 600/1973 as in force until 31 December 2026, F29 and F43). The
difference goes on the payslip: withheld, refunded or split into instalments.

A wrong adjustment does not show in the monthly checks: it agrees with itself. It surfaces in May, in the employee's
tax return, or in an audit of the employer. That is why it should be rerun independently of the software.

## The calculation

For each employee, over January to December 2026 and the extra salaries:

| Quantity | How | Source |
|---|---|---|
| Days worked | From 1 January, or the hire date, to 31 December | F25 |
| Taxable income for the year | Monthly taxable pay + thirteenth and fourteenth salaries net of their contributions (client's rate, C03) | F05, F14 |
| Tax withheld | Monthly withholdings + those on the extra salaries, at monthly bands with no credits | F24, F28 |
| Tax-wedge payment made | Monthly amounts + those on the extra salaries, at the month's estimated percentage | F26, S13 |
| Integrative payment made | Monthly twelfths | F27 |
| Net tax for the year | Gross tax on the year's income − art. 13 credit − further credit, both × days / 365 | F24-F26, F44 |
| Tax-wedge payment due | Year's income × percentage on income annualised, up to €20,000 | F26 |
| Integrative payment due | Up to €1,200 × days / 365, subject to the tax-capacity condition | F27 |

Each item's adjustment is what is due minus what was withheld or paid. It is the calculation check C21 applies to a
leaver (`regole.conguaglio_cessazione`), run on 31 December for everyone; a test redoes it by hand for one employee.

**Effect on net pay**: −IRPEF adjustment + tax-wedge + integrative payment. Positive is in the employee's favour.

**Instalments.** Tax-wedge relief recovered over €60 is split into ten equal instalments (L. 207/2024, art. 1(7),
F44); the integrative payment over €60 into eight (D.L. 3/2020, art. 1(3), F45). Below, it is recovered at once.

**Insufficient pay.** When December's net pay cannot cover the debt (counting only the first instalment of any
recovery), the employee can pay the difference to the employer or authorise withholding from later pay, at 0.50%
interest a month; what is not withheld is reported (F43). The form is in the
[templates](../../templates/en/insufficient-pay-election.md).

## The causes

Causes add up, but a payroll professional has to tell the employee why in one sentence. The module assigns one, the
first that applies in this order (S14):

| Cause | When | Mechanism | Usual sign |
|---|---|---|---|
| Hired in 2026 | Fewer than 365 days | The monthly estimate projects 14 full salaries; real income is lower, so credits and the integrative payment are higher | Refund |
| Promotion or part-time change | An event recorded in the year | The estimate changes mid-year | Either |
| Tax-wedge or integrative-payment threshold | Either item's adjustment is non-zero | The monthly estimate and real income fall in different bands (€8,500, €15,000, €20,000, €28,000) | Either |
| Income over €28,000 | Year's income in the second band | Extra salaries withheld at 23% of the monthly bands; the year taxes them at 33% | Owe, always |
| Overtime | At least one month with overtime | That month projects a higher income onto the whole year | Small, either |
| Rounding | None of the above | The estimates agree with the year to within a few euros | Near zero |

## Reading it

- **The second-band debt is known in January.** It is not a software error but the withholding rule for extra
  salaries. Tell the employee before December's payslip.
- **A large refund for someone hired in the year is normal.** For someone employed since January without events it
  is not: find the item that explains it.
- **Instalments are not optional.** Above €60 the law requires them; a single recovery above the threshold is an
  error.
- **Before the adjustment, the data the software lacks.** Other employment in the year, dependants, deductions: ask
  the employee ([template](../../templates/en/year-end-data-request.md)). Without them the result is right for the
  payslip and wrong for the person.

## What it cannot do

- **Dependants, deductions, other income, a second withholding agent** (S11).
- **Regional and municipal surcharges**, withheld the following year and not modelled.
- **2027.** From 1 January 2027 art. 23 DPR 600/1973 is no longer in force and the rule moves to the consolidated act
  on payments and collection (F46); the further credit in art. 1(6) L. 207/2024 is repealed by the new consolidated
  income tax act (F47). The articles replacing them have not been read: recheck the 2027 adjustment against the new
  rules before using this module.
