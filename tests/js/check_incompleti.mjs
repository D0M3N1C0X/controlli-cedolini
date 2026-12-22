// Un export vero è incompleto: toglie una colonna alla volta, e rende illeggibile un valore alla volta, dai dati di
// esempio. Il motore non si ferma mai, non inventa segnalazioni e scrive quale controllo non ha fatto e perché (D41).
import { readFileSync } from "node:fs";
import { esegui, leggiCsv, normalizza, prossimaTranche, SERVE, CONTROLLI } from "../../web/controlli.js";

const radice = new URL("../../", import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), "utf8");
const { cfg, ccnl } = JSON.parse(leggi("web/inputs.json"));
const RIGHE = leggiCsv(leggi("data/cedolini.csv")), F24 = normalizza(leggiCsv(leggi("data/f24.csv")), false);
const COLONNE = Object.keys(RIGHE[0]).filter((c) => !["mese", "matricola", "cliente"].includes(c));
let prove = 0, errori = 0;
const vero = (ok, cosa) => { prove++; if (!ok && ++errori <= 25) console.error("errore:", cosa); };
const id = (a) => [a.controllo, a.cliente, a.matricola].join("|");
const giro = (righe, assenti = []) => {
  const problemi = [], n = normalizza(righe, false, problemi);
  const corr = n.filter((r) => r.mese === cfg.mese), prec = n.filter((r) => r.mese === cfg.mese_precedente);
  const c = { ...cfg, colonne_assenti: assenti, colonne_assenti_prima: assenti };
  const r = esegui(corr, prec, F24, ccnl, c);
  prossimaTranche(corr, ccnl, c).forEach((x) => vero(Number.isFinite(x.da_pagare), `prossima tranche senza numero (${assenti})`));
  r.anomalie.forEach((a) => vero(!/NaN|undefined|null/.test(`${a.atteso} ${a.trovato} ${a.differenza ?? ""}`), `${id(a)} senza un numero (${assenti})`));
  return { ...r, problemi, corr };
};
const base = giro(RIGHE), intere = new Set(base.anomalie.map(id));
vero(base.problemi.length === 0, "i dati di esempio si leggono tutti");
vero(Object.keys(CONTROLLI).every((k) => base.svolti[k] > 0), `ogni controllo è svolto sui dati di esempio: ${JSON.stringify(base.svolti)}`);

for (const col of COLONNE) {
  const r = giro(RIGHE.map(({ [col]: _, ...x }) => x), [col]);
  // le voci che entrano nelle somme (bonus, tredicesima...) spostano C06: la pagina lo scrive accanto alla segnalazione
  const nuove = r.anomalie.filter((a) => !intere.has(id(a)) && a.controllo !== "C06" && a.controllo !== "C10");
  const ammesse = { evento: ["C07"], part_time: [], malattia_inps: ["C03", "C22"], maternita_inps: ["C03", "C22"], integrazione_datore: ["C22"],
    malattia_esente: ["C16"], permessi_goduti: ["C18"], permessi_residuo: [], data_cessazione: ["C11", "C12", "C20"], qualifica: [] }[col] ?? [];
  vero(nuove.every((a) => ammesse.includes(a.controllo)), `senza ${col}: segnalazioni inventate ${[...new Set(nuove.map((a) => a.controllo))]}`);
  // C10 confronta le colonne che ci sono, quindi si fa anche se ne manca una
  for (const [k, serve] of Object.entries(SERVE)) {
    if (k !== "C10" && serve.includes(col)) vero(r.svolti[k] === 0 && Object.keys(r.saltati[k] ?? {}).length > 0, `senza ${col}: ${k} va dichiarato non fatto (${r.svolti[k]}, ${JSON.stringify(r.saltati[k])})`);
  }
}
// un valore illeggibile per volta: gli altri cedolini non cambiano
const NUMERICHE = ["part_time", "tabellare", "scatti", "superminimo", "straordinari", "lordo", "contributi_inps", "irpef", "altre_trattenute",
  "netto", "quota_tfr", "ferie_godute", "ferie_residuo", "data_assunzione", "bonus_cuneo", "permessi_residuo", "ratei_13"];
const k0 = RIGHE.findIndex((r) => r.mese === cfg.mese);
for (const col of NUMERICHE) {
  const r = giro(RIGHE.map((x, i) => (i === k0 ? { ...x, [col]: "n.d." } : x)));
  const mat = RIGHE[k0].matricola;
  vero(r.problemi.length === 1 && r.problemi[0].campo === col && r.problemi[0].matricola === mat, `${col} illeggibile: ${JSON.stringify(r.problemi)}`);
  const altri = (l) => l.filter((a) => a.matricola !== mat && a.controllo !== "C08").map(id).join();
  vero(altri(r.anomalie) === altri(base.anomalie), `${col} illeggibile cambia altri cedolini`);
  vero(r.anomalie.filter((a) => a.matricola === mat).every((a) => intere.has(id(a))), `${col} illeggibile inventa una segnalazione: ${r.anomalie.filter((a) => a.matricola === mat && !intere.has(id(a))).map(id)}`);
}
console.log(`${prove - errori} prove su ${prove} con export incompleti`);
process.exit(errori ? 1 : 0);
