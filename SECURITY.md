# Security

**controlli-cedolini** is a portfolio project: pre-release checks on **synthetic** payslips, with a report, a
spreadsheet and a browser tool. It holds no real personal data and runs no service.

## Reporting a problem

Please report it privately, not as a public issue:
**[Report a vulnerability](https://github.com/D0M3N1C0X/controlli-cedolini/security/advisories/new)** (the *Security* tab).
Say what you ran and what happened. It is maintained by one person: expect an answer within a week.

## What it is built to withstand

- **The browser tool keeps your file on your machine.** It runs in the page: a file you load is read in your browser
  and sent nowhere; the page fetches only its own files from the same site.
- **The pipeline reads only its own files** and the official sources named in `docs/fonti.md`, with the date they were read.
- **Dependencies are pinned** and every output is rebuilt and compared in CI, so a changed package shows up as a
  changed file. CodeQL scans the code and the workflows on every change; Dependabot raises security fixes.

## What it does not try to do

- It is not a product to run on real payslips without a review of your own: the method is the point.
- It is not a certification, and it gives no payroll, social security, tax or legal advice.
