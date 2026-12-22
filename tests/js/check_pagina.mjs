// La pagina in un browser vero: esempio, segnalazioni chiuse e ritrovate, export incompleto, export a righe, uso senza rete.
//   node tests/js/check_pagina.mjs        serve Playwright con Chromium (in CI lo installa il job "page")
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize as percorso } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { leggiCsv } from "../../web/controlli.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const radice = fileURLToPath(new URL("../../", import.meta.url));
const TIPI = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".csv": "text/csv" };
const server = createServer(async (q, r) => {
  let p = percorso(decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (p === "/") p = "/index.html";
  try {                                                      // come sul sito: web/ più i due file di esempio
    const f = ["/cedolini.csv", "/f24.csv"].includes(p) ? join(radice, "data", p) : join(radice, "web", p);
    const b = await readFile(f);
    r.writeHead(200, { "content-type": TIPI[extname(f)] ?? "application/octet-stream" }).end(b);
  } catch { r.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const URL_ = `http://localhost:${server.address().port}/`;
const RIGHE = leggiCsv(readFileSync(join(radice, "data/cedolini.csv"), "utf8"));
const csv = (righe) => { const h = Object.keys(righe[0]); return Buffer.from([h, ...righe.map((r) => h.map((k) => r[k] ?? ""))].map((l) => l.join(";")).join("\n")); };
const file = (nome, righe) => ({ name: nome, mimeType: "text/csv", buffer: csv(righe) });

const browser = await chromium.launch();
let fatte = 0;
async function prova(nome, fn, { subito, lento, ...opzioni } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", acceptDownloads: true, ...opzioni });
  const p = await contesto.newPage(), errori = [], fuori = [];
  p.setDefaultTimeout(10000);
  if (lento) await p.route("**/inputs.json", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  p.on("pageerror", (e) => errori.push(e.message));
  p.on("console", (m) => m.type() === "error" && errori.push(m.text()));
  p.on("request", (r) => { if (!r.url().startsWith(URL_) && !/^(data|blob):/.test(r.url())) fuori.push(r.url()); });
  try {
    await p.goto(URL_);
    if (!subito) await p.waitForSelector("#griglia .q");
    await fn(p, contesto, errori);
    assert.deepEqual(errori, []); assert.deepEqual(fuori, []);
    fatte++;
  } catch (e) { console.error(`errore in "${nome}": ${e.message}`); process.exitCode = 1; }
  await contesto.close();
}
const titolo = (p) => p.textContent("#h-esito");
const carica = async (p, f) => { await p.setInputFiles("#file-mese", f); await p.waitForSelector("#passo-clienti:not([hidden])"); };

await prova("l'esempio dà le segnalazioni attese", async (p) => {
  await p.click("#esempio");
  await p.waitForSelector(".segn");
  assert.match(await titolo(p), /^69 segnalazioni su 65 dei 182 cedolini$/);
  assert.equal(await p.locator(".celle .q").count(), 182);
  await p.click('[data-lang="en"]');
  assert.match(await titolo(p), /^69 flags on 65 of 182 payslips$/);
  assert.ok(!/undefined|NaN|\{\w+\}/.test(await p.innerText("body")));
});
await prova("una segnalazione chiusa con una nota si ritrova dopo aver riaperto la pagina", async (p) => {
  await carica(p, file("mese.csv", RIGHE));
  await p.click("#esegui");
  await p.locator(".segn summary").first().click();
  await p.locator(".segn input[value=accettata]").first().check();
  await p.locator(".segn textarea").first().fill("accordo <b>individuale</b>");
  await p.locator("#f-cerca").focus();
  const matricola = await p.locator(".segn .chi b").first().textContent();
  assert.equal(await p.locator(".celle .chiuso").count(), 1);
  await p.reload();
  await carica(p, file("mese.csv", RIGHE));
  await p.click("#esegui");
  await p.selectOption("#f-stato", "accettata");
  assert.equal(await p.locator(".segn").count(), 1);
  assert.equal(await p.locator(".segn .chi b").first().textContent(), matricola);
  await p.locator(".segn summary").first().click();
  assert.equal(await p.locator(".segn textarea").first().inputValue(), "accordo <b>individuale</b>");
  const scarico = p.waitForEvent("download");
  await p.click("#scarica-xlsx");
  assert.match((await scarico).suggestedFilename(), /^segnalazioni_2026-09\.xlsx$/);
  await p.click("#lavoro-cancella"); await p.click("#lavoro-cancella");
  assert.equal(await p.evaluate(() => localStorage.getItem("controlli-cedolini.lavoro")), null);
});
await prova("ogni cliente ha il suo contratto, e la media confermata si ricorda", async (p) => {
  await carica(p, file("mese.csv", RIGHE));
  const scelti = await p.locator('[data-k="ccnl"]').evaluateAll((l) => l.map((x) => x.value));
  assert.deepEqual(scelti, ["terziario", "terziario", "terziario", "metalmeccanico", "turismo", "logistica"]);
  await p.locator('[data-k="media_semestre"]').first().fill("14.5");
  await p.locator('[data-k="media_semestre"]').first().press("Tab");
  await p.reload();
  await carica(p, file("mese.csv", RIGHE));
  assert.equal(await p.locator('[data-k="media_semestre"]').first().inputValue(), "14.5");
});
await prova("un export con poche colonne si controlla lo stesso e dice cosa manca", async (p) => {
  const poche = RIGHE.map(({ matricola, codice_fiscale, livello, part_time, tabellare }, i) => ({ matricola, codice_fiscale, livello, part_time, tabellare: i === 200 ? "n.d." : tabellare }));
  await carica(p, file("poche.csv", poche.slice(179)));
  assert.equal(await p.locator(".cliente").count(), 1);
  await p.click("#esegui");
  const c = await p.innerText("#copertura");
  assert.match(c, /C06[^\n]*manca la colonna/);
  assert.match(c, /C09[^\n]*182/);
  assert.match(await p.innerText("#avvisi"), /1 valori non si leggono/);
});
await prova("un export a righe si legge, e la voce sconosciuta si abbina a mano", async (p) => {
  const voci = ["tabellare", "scatti", "superminimo", "straordinari", "lordo", "contributi_inps", "irpef", "altre_trattenute", "netto"];
  const lunghe = RIGHE.filter((r) => r.mese === "2026-09" && r.cliente === "C").flatMap((r) => voci.map((v) => ({ Mese: "09/2026", Ditta: "C", Matricola: r.matricola, Livello: r.livello,
    "Data assunzione": r.data_assunzione, "Part time": r.part_time, "Codice voce": v === "straordinari" ? "0999" : `V${voci.indexOf(v)}`,
    "Descrizione voce": v === "straordinari" ? "Voce interna" : v.replace(/_/g, " "), Importo: r[v].replace(".", ",") })));
  await carica(p, file("righe.csv", lunghe));
  assert.match(await p.textContent("#voci-sub"), /1 sono ancora da abbinare/);
  await p.click("#esegui");
  assert.match(await p.innerText("#copertura"), /C06[^\n]*voci da abbinare/);
  await p.click("#voci-box summary");
  await p.locator("#voci-mappa select").first().selectOption("straordinari");
  await p.click("#esegui");
  assert.match(await p.innerText("#copertura"), /C06[^\n]*\t27/);
});
await prova("con la rete lenta i pulsanti aspettano le regole, e il primo clic funziona", async (p) => {
  assert.equal(await p.locator("#esempio").isDisabled(), true);
  await p.click("#esempio");
  await p.waitForSelector(".segn");
}, { subito: true, lento: true });
await prova("al telefono niente esce dallo schermo", async (p) => {
  await p.click("#esempio");
  await p.waitForSelector(".segn");
  await p.locator(".segn summary").first().click();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
}, { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
await prova("dopo la prima apertura funziona senza rete", async (p, contesto) => {
  await p.evaluate(async () => { await navigator.serviceWorker.register("./sw.js"); await navigator.serviceWorker.ready; });
  await p.reload();
  await contesto.setOffline(true);
  await p.reload();
  await p.click("#esempio");
  await p.waitForSelector(".segn");
}, { serviceWorkers: "allow" });
await prova("la pagina non può parlare con altri siti", async (p, _, errori) => {
  const esito = await p.evaluate(() => fetch("https://example.org/", { mode: "no-cors" }).then(() => "inviato", () => "bloccato"));
  assert.equal(esito, "bloccato");
  assert.ok(errori.some((e) => /Content Security Policy/i.test(e)));
  errori.length = 0;
});
await browser.close(); server.close();
console.log(`${fatte} prove nella pagina`);
