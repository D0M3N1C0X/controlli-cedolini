# Operating guide: checking payslips every month

The English version of the [guida operativa](../guida-operativa.md), for international teams that supervise Italian
payroll. A payroll team processing payslips for several clients, each on its own collective agreement (CCNL:
Commerce, Metalworking industry, Tourism, Logistics), stops errors **before** they reach the client. It works with
the [browser tool](https://d0m3n1c0x.github.io/controlli-cedolini/strumento/) or the
[workbook](../../deliverables/foglio_controllo_cedolini.xlsx): same logic, same results. What each check does is in
the [catalogue](../catalogo-controlli.md) (Italian).

## Who does what

| Step | Payroll operator | Reviewer | Client contact |
|---|---|---|---|
| 0. Client parameters | does | approves | supplies data |
| 1. The month's events | collects | | confirms |
| 2-3. Export and checks | does | | |
| 4. Triage of flags | does | consulted on medium | consulted |
| 5. Fix and rerun | does | | |
| 6. Release | prepares | **decides** | |
| 7. Send and F24 | does | | receives |
| 8. Monthly log | fills in | reads | |

## Before the first month, and at every contract renewal

**0. Client parameters**: the employee's INPS rate from the client's position (9.19% is only the general rate); the
client's CCNL, which sets minimums, seniority steps, number of monthly salaries, leave, notice, sick pay; whether the
client pays into the FIS (an industrial employer does not); which personal allowances can absorb a contractual rise
(the hiring letter says, not the software). Also the semester's average headcount from the INPS position (decides
CIGS and FIS, C03) and current headcount (decides reduced-hours leave, C18).

## Every month

1. **Events.** Ask the client what changed: hires, overtime, promotions, part-time changes. Record every real change
   in the `evento` column; without it C07 and C10 flag it, as they should.
2. **Export.** This month's and last month's payslips in the
   [template](https://d0m3n1c0x.github.io/controlli-cedolini/strumento/modello_cedolini.csv), and the month's F24.
   Optional columns enable more checks: accruals (C11), leavers (C12-C14), absences, leave and severance, tax-wedge
   and integrative payment (C15-C21).
3. **Checks.** Load the files in the tool, review the columns and each client's agreement and headcount, then check; or
   paste them into the workbook. The tool lists the checks it could not do and why.
4. **Triage.** High priority (C01-C03, C06, C08-C10, C12-C15, C17, C19) is fixed before sending; medium (C04, C05,
   C07, C11, C16, C18) is fixed or explained in writing for the reviewer. A false alarm is logged with its reason.
5. **Fix and rerun** until no high-priority flag is left.
6. **Release** when: no high-priority flags; every medium one fixed or explained; C08 clear for every client; events
   confirmed by the client.
7. **Send** payslips; the F24 only once C08 is clear.
8. **Log** one row per client per month: payslips, flags by check, real errors, false alarms, minutes. After two or
   three months it tells you what the checks catch and what they cost.

## December: the year-end adjustment

The year-end adjustment is a check of its own: it always agrees with itself, and an error shows only in May, in the
employee's tax return. Method in [year-end-adjustment.md](year-end-adjustment.md).

| When | Step | Who | Output |
|---|---|---|---|
| October | [Ask employees for the data](../../templates/en/year-end-data-request.md) the software lacks: other employment, dependants, credits not to apply | Operator, client | Entered by November |
| November | Rerun the adjustment on November's year-to-date plus December estimated; warn anyone who will owe more than 10% of net pay, starting with those over €28,000 | Operator | [Notice](../../templates/en/year-end-adjustment-notice.md) before the payslip |
| December | Run the adjustment in the software and rerun it independently; explain every difference over €1 | Operator, reviewer | [Close checklist](../../templates/en/year-end-close-checklist.md) signed |
| December | Recoveries of tax-wedge relief or integrative payment over €60 in instalments (ten and eight), never at once | Operator | Instalments set up |
| December | Net pay below the debt: the employee chooses to pay or defer at 0.50% a month | Operator, employee | [Signed election](../../templates/en/insufficient-pay-election.md) |
| January | F24 with December's withholdings: C08 as every month | Operator | F24 equal to payslips |
| January 2027 | Reread the sources: from 2027 the adjustment rule and the further credit move to the consolidated acts (F46, F47) | Reviewer | [fonti.md](../fonti.md) updated |

**Reading the result.**

| Result | Meaning | Action |
|---|---|---|
| Debt for employees over €28,000 | Extra salaries withheld at 23%, taxed at 33% over the year | Normal: warn in advance, do not "fix" |
| Large refund for someone hired in the year | The monthly estimate projected 14 full salaries | Normal |
| Large debt or refund for someone employed all year with no events | Something is wrong in the months | Redo the months: IRPEF table, credits, tax-wedge (C20) |
| Recovery over €60 in one go | Instalments not set up | Fix before the payslip |
| Software and independent rerun differ | Different data (other income, dependants) or a different rule | Ask for the data or reread the rule; do not force it |

## When the check is wrong

It happens: a rule may not cover a case, or the source may have changed. Do not force the payslip to make the check
pass. Log the case, verify the rule in [fonti.md](../fonti.md) and, if needed, change the rule as
[architecture.md](../architecture.md) explains.
