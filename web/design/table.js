// strumenti-design 1.1.1 · table.js, with one addition kept here: `fields` finds the header row under a title
// Turns a file the user picked (CSV or Excel) into rows of objects, and matches its columns to the ones a tool
// needs. Everything runs in the page: the file is read with the browser's own File API and never uploaded.
//
//   readTable(file, { fields })           -> { headers, rows, decimalComma, sheet }
//   parseCsv(text)                        -> { headers, rows, decimalComma }
//   matchColumns(headers, fields, saved)  -> { mapping, missing }
//   rememberMapping(key, headers, mapping) / savedMapping(key, headers)

import { readXlsx } from "./xlsx.js";

export const normalise = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[łŁ]/g, "l").toLowerCase()
  .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

// Where the header is: the row that names the most fields the tool knows, among the first 30. Exports often start with
// a title ("Cedolini settembre 2026", the company's name). Without a recognised name, the first row that is not empty.
function headerRow(rows, fields = []) {
  const known = new Set(fields.flatMap((f) => [f.key, ...(f.aliases || [])]).map(normalise));
  let best = Math.max(0, rows.findIndex((r) => r.some((v) => v !== "" && v !== null))), most = 0;
  rows.slice(0, 30).forEach((r, i) => {
    const n = new Set(r.map(normalise).filter((h) => known.has(h))).size;
    if (n > most) { most = n; best = i; }
  });
  return { at: best, known: most };
}

export function parseCsv(text, fields) {
  text = text.replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 30).join("\n");           // a title line above the header has no separators
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
  const records = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v !== "")) records.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((v) => v !== "")) records.push(row);
  records.splice(0, headerRow(records, fields).at);
  const headers = (records.shift() || []).map((h) => h.trim());
  const rows = records.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
  return { headers, rows, decimalComma: decimalMark(rows, sep === ";") };
}

// Is the decimal mark a comma? Read it from the numbers themselves: a semicolon file can still write 1539.70,
// and a comma file can write "1539,70" in quotes. Only when the numbers do not tell (no decimals at all) does
// the separator decide: semicolon files come from Italian, Polish or German Excel, which use the comma.
export function decimalMark(rows, fallback) {
  let comma = 0, dot = 0;
  for (const r of rows.slice(0, 500)) {
    for (const v of Object.values(r)) {
      const s = String(v).trim().replace(/[\s€$£%]/g, "");
      if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^-?\d+,\d+$/.test(s) && !/^-?\d{1,3}(,\d{3})+$/.test(s)) comma++;
      else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s) || /^-?\d+\.\d+$/.test(s) && !/^-?\d{1,3}(\.\d{3})+$/.test(s)) dot++;
    }
  }
  return comma === dot ? fallback : comma > dot;
}

export async function readTable(file, { sheet, fields } = {}) {
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
    const sheets = await readXlsx(await file.arrayBuffer());
    // a cover sheet can come first: the sheet that names the most fields wins, then the first one with rows
    const known = new Map(sheets.map((s) => [s, headerRow(s.rows, fields).known]));
    const richest = sheets.reduce((a, s) => (known.get(s) > (known.get(a) ?? 0) ? s : a), null);
    const chosen = sheets.find((s) => s.name === sheet) || richest || sheets.find((s) => s.rows.length > 1) || sheets[0];
    if (!chosen) throw new Error("empty workbook");
    const [head = [], ...body] = chosen.rows.slice(headerRow(chosen.rows, fields).at);
    const headers = head.map((h) => String(h ?? "").trim());
    const rows = body.filter((r) => r.some((v) => v !== "" && v !== null))
      .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
    return { headers, rows, decimalComma: false, sheet: chosen.name, sheets: sheets.map((s) => s.name) };
  }
  if (name.endsWith(".xls")) throw new Error("old .xls format: save the file as .xlsx or CSV");
  return { ...parseCsv(await file.text(), fields), sheet: null, sheets: [] };
}

// fields: [{ key, required, aliases: [...] }]. A header matches a field when its normalised form equals the key or
// one of the aliases. Saved choices win over guesses.
export function matchColumns(headers, fields, saved = {}) {
  const byNorm = new Map(headers.map((h) => [normalise(h), h]));
  const mapping = {};
  for (const f of fields) {
    if (saved[f.key] && headers.includes(saved[f.key])) { mapping[f.key] = saved[f.key]; continue; }
    const hit = [f.key, ...(f.aliases || [])].map(normalise).find((n) => byNorm.has(n));
    if (hit) mapping[f.key] = byNorm.get(hit);
  }
  const missing = fields.filter((f) => f.required && !mapping[f.key]).map((f) => f.key);
  return { mapping, missing };
}

// Renames each row's columns to the tool's own keys; fields left unmapped are simply absent.
export const applyMapping = (rows, mapping) => rows.map((r) =>
  Object.fromEntries(Object.entries(mapping).filter(([, h]) => h).map(([k, h]) => [k, r[h]])));

const storageKey = (key, headers) => `strumenti.colonne.${key}.${normalise([...headers].sort().join("|")).slice(0, 180)}`;
export function savedMapping(key, headers) {
  try { return JSON.parse(localStorage.getItem(storageKey(key, headers)) || "{}"); } catch { return {}; }
}
export function rememberMapping(key, headers, mapping) {
  try { localStorage.setItem(storageKey(key, headers), JSON.stringify(mapping)); } catch { /* private mode: fine */ }
}

export function download(bytes, filename, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
