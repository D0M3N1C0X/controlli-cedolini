# Roadmap

What comes next, in order of value to a payroll team. Each item says why it matters and what it needs. The dates are
an intention, not a promise.

| # | What | Why it matters | What it needs | When |
|---|---|---|---|---|
| 1 | **Measures from real use**: real errors, false alarms and time spent on a month of real payslips | Today precision is measured only on errors I planted | A client willing to try the browser tool: the files stay with them | As soon as possible |
| 2 | **Blue-collar and travelling staff** in the agreements added in v2.2 | C22 and the sickness rules hold for white-collar staff (D30), and the browser tool skips them when the file says someone is blue-collar (D42); blue-collar workers have another INPS base and other notice periods | The INPS rules for blue-collar workers (paid days) and the parts of the Metalmeccanico and Logistica agreements about them | 2027 |
| 3 | **Column mappings** from the exports of the most used payroll software to the model's columns | The browser tool matches columns and pay items by name and remembers what you choose, but the first time someone has to check them | A real export (the column names only) for each product | With item 1 |
| 4 | **More agreements** after the four of v2.2 (Terziario, Metalmeccanico, Turismo, Logistica): one row in `config.CCNL` and one table per agreement | The per-agreement engine is there (D28): each new CCNL is work on sources, not on code | The primary source of each agreement, and the current Terziario text from the CNEL archive | 2027 |
| 5 | **The full F24**: the employer's INPS share and the income tax surcharges | C08 reconciles only withholding under code 1001 and employee contributions | Employer rates by position; tax codes 3802 and 3848 | 2027 |

A whole year of payslips and nine configuration errors (section 5 of the report) show that personnel records are the
blind spot of arithmetic checks: comparing them with the client's documents, at hiring and at every C10 flag, remains
a manual step.

Pay in lieu of notice, once item 2, has been C23 since November 2026.

The choices behind the project are in [decisioni.md](decisioni.md) (in Italian); what is already done is in the
[CHANGELOG](../CHANGELOG.md).
