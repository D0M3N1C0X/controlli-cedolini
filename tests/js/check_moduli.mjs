// I moduli della pagina che non hanno bisogno del browser: export a righe, clienti, lavoro salvato.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { data, esegui, leggiCsv, normalizza, numero } from "../../web/controlli.js";
import { CAMPI_RIGHE, CAMPI_PERSONA, CAMPI_VOCE, elencoVoci, inCedolini, aRighe, suggerisci } from "../../web/voci.js";
import { decodeText, matchColumns, parseCsv, readTable } from "../../web/design/table.js";
import { CAMPI_CEDOLINI, colonneVuote, normalizzaMese, mesePrima } from "../../web/campi.js";
import { proponi, posizioni, leggiCcnl, CONTRATTI } from "../../web/clienti.js";
import { apriLavoro } from "../../web/lavoro.js";
import { writeXlsx } from "../../web/design/xlsx.js";

const radice = new URL("../../", import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), "utf8");
const { cfg, ccnl } = JSON.parse(leggi("web/inputs.json"));
const RIGHE = leggiCsv(leggi("data/cedolini.csv")), F24 = normalizza(leggiCsv(leggi("data/f24.csv")), false);
const id = (l) => l.map((a) => [a.controllo, a.cliente, a.matricola, a.atteso, a.trovato].join("|"));
const giro = (righe, c = cfg) => {
  const n = normalizza(righe, false, []);
  return esegui(n.filter((r) => r.mese === cfg.mese), n.filter((r) => r.mese === cfg.mese_precedente), F24, ccnl, c);
};
const base = giro(RIGHE);
let fatti = 0;
const prova = (nome, fn) => { try { fn(); fatti++; } catch (e) { console.error(`errore in "${nome}": ${e.message}`); process.exitCode = 1; } };

// gli stessi cedolini scritti una riga per voce
const persona = new Set(CAMPI_PERSONA.map((f) => f.key));
const QUANTITA = new Set(["scatti_n", "ferie_maturate", "ferie_godute", "ferie_residuo", "ratei_13", "ratei_14", "preavviso_giorni", "permessi_maturati",
  "permessi_goduti", "permessi_residuo", "giorni_lavoro_anno", "malattia_evento_n"]);
const lunghe = RIGHE.flatMap((r) => {
  const p = Object.fromEntries(Object.entries(r).filter(([k]) => persona.has(k)));
  return Object.entries(r).filter(([k, v]) => !persona.has(k) && v !== "").map(([k, v]) => {
    const meno = ["irpef", "contributi_inps", "altre_trattenute", "assenza_trattenuta"].includes(k) && Number(v) ? `-${v}` : v;
    return { ...p, "Codice voce": `V_${k}`, "Descrizione voce": k.replace(/_/g, " "), Importo: QUANTITA.has(k) ? "" : meno, "Quantità": QUANTITA.has(k) ? v : "" };
  });
});
const testate = Object.keys(lunghe[0]);
const mr = matchColumns(testate, CAMPI_RIGHE).mapping, mp = matchColumns(testate, CAMPI_PERSONA).mapping;
prova("riconosce un export a righe, e non scambia per tale quello normale", () => {
  assert.equal(aRighe(lunghe, mr, mp), true);
  const h = Object.keys(RIGHE[0]);
  assert.equal(aRighe(RIGHE, matchColumns(h, CAMPI_RIGHE).mapping, matchColumns(h, CAMPI_PERSONA).mapping), false);
});
prova("dalle righe tornano le stesse segnalazioni", () => {
  const voci = elencoVoci(lunghe, mr, false);
  assert.deepEqual(voci.filter((v) => !v.campo).map((v) => v.codice), []);
  assert.deepEqual(id(giro(inCedolini(lunghe, mr, mp, voci, false)).anomalie), id(base.anomalie));
});
prova("una voce da abbinare ferma la quadratura di quel cedolino e lo dichiara", () => {
  const una = lunghe.findIndex((r) => r.mese === cfg.mese);
  const con = [...lunghe, { ...lunghe[una], "Codice voce": "0999", "Descrizione voce": "Premio strano", Importo: "10" }];
  const voci = elencoVoci(con, mr, false);
  assert.equal(voci.find((v) => v.codice === "0999").campo, "");
  assert.deepEqual(giro(inCedolini(con, mr, mp, voci, false)).saltati.C06, { voci: 1 });
  const decisa = voci.map((v) => (v.codice === "0999" ? { ...v, campo: "-" } : v));
  assert.equal(giro(inCedolini(con, mr, mp, decisa, false)).saltati.C06, undefined);
});
prova("competenze e trattenute in due colonne, con la virgola italiana e il meno in coda", () => {
  const righe = [["001", "Paga base", "1.500,00", ""], ["100", "Contributi INPS", "", "142,35-"], ["001", "Paga base", "39,70", ""]]
    .map(([v, d, c, t]) => ({ Matricola: "7", "Codice voce": v, "Descrizione voce": d, Competenze: c, Trattenute: t }));
  const r = matchColumns(Object.keys(righe[0]), CAMPI_RIGHE).mapping, p = matchColumns(Object.keys(righe[0]), CAMPI_PERSONA).mapping;
  const [ced] = inCedolini(righe, r, p, elencoVoci(righe, r, true), true);
  assert.equal(ced.tabellare, 1539.7);
  assert.equal(ced.contributi_inps, 142.35);
});
prova("ogni voce ha un nome che la riconosce", () => CAMPI_VOCE.forEach((f) => assert.equal(suggerisci(f.key), f.key)));
prova("i mesi come li scrivono gli export", () => {
  for (const s of ["2026-09", "2026-09-01", "09/2026", "01/09/2026", "202609", "settembre 2026", "Sep 2026"]) assert.equal(normalizzaMese(s), "2026-09", s);
  for (const s of ["", "13/2026", "mah"]) assert.equal(normalizzaMese(s), "", s);
  assert.equal(mesePrima("2026-01"), "2025-12");
});
const settembre = normalizza(RIGHE, false).filter((r) => r.mese === cfg.mese);
prova("il contratto di ogni cliente si riconosce dai minimi", () => {
  const c = proponi(settembre, ccnl, cfg);
  assert.deepEqual(Object.fromEntries(c.map((x) => [x.nome, x.ccnl])), Object.fromEntries(Object.entries(cfg.posizioni).map(([k, v]) => [k, v.ccnl])));
  assert.ok(c.every((x) => x.stimato && x.dipendenti === x.cedolini));
  assert.deepEqual(Object.keys(posizioni(c)), Object.keys(cfg.posizioni));
});
prova("una scelta salvata vince sulla proposta", () => {
  const c = proponi(settembre, ccnl, cfg, { A: { ccnl: "logistica", media_semestre: 3, dipendenti: 4, fis: true } });
  assert.deepEqual([c[0].ccnl, c[0].media_semestre, c[0].stimato], ["logistica", 3, false]);
});
prova("il nome del contratto scritto nel file", () => {
  assert.equal(leggiCcnl("CCNL Terziario Confcommercio"), "terziario");
  assert.equal(leggiCcnl("Turismo - Confcommercio"), "turismo");
  assert.equal(leggiCcnl("Metalmeccanica Artigianato"), null);
});
// gli stessi cedolini scritti come li scrive un altro software: le segnalazioni non cambiano (D46)
const senzaVuoti = (l) => l.map(({ controllo, cliente, matricola }) => [controllo, cliente, matricola].join("|"));
const riscritti = (fn, f24 = F24) => {
  const n = normalizza(RIGHE.map((r) => fn({ ...r })), false, []);
  return esegui(n.filter((r) => r.mese === cfg.mese), n.filter((r) => r.mese === cfg.mese_precedente), f24, ccnl, cfg);
};
const su = (r, k) => (r.svolti[k] ?? 0) + Object.values(r.saltati[k] ?? {}).reduce((a, b) => a + b, 0);
prova("celle vuote al posto degli zeri e del tempo pieno", () => {
  for (const pt of ["", "0"]) assert.deepEqual(senzaVuoti(riscritti((r) => { if (Number(r.part_time) === 1) r.part_time = pt; return r; }).anomalie), senzaVuoti(base.anomalie));
  const r = riscritti((x) => { for (const k of Object.keys(x)) if (k !== "part_time" && k !== "preavviso_giorni" && /^0(\.0+)?$/.test(x[k])) x[k] = ""; return x; });
  assert.deepEqual(senzaVuoti(r.anomalie), senzaVuoti(base.anomalie));
  for (const k of ["C11", "C18"]) assert.equal(su(r, k), settembre.length, `${k} non dice su quanti cedolini è stato fatto`);
});
prova("date a due cifre, livelli in minuscolo e tipi di cessazione per esteso", () => {
  const corte = (x) => { for (const [k, v] of Object.entries(x)) if (/^\d{4}-\d\d-\d\d$/.test(v)) x[k] = `${v.slice(8)}/${v.slice(5, 7)}/${v.slice(2, 4)}`; return x; };
  const tipi = { dimissioni: "Dimissioni volontarie", licenziamento: "Licenziamento per GMO", "": "" };
  const altri = [corte, (x) => ({ ...x, livello: x.livello.toLowerCase() }), (x) => ({ ...x, tipo_cessazione: tipi[x.tipo_cessazione] })];
  for (const fn of altri) assert.deepEqual(senzaVuoti(riscritti(fn).anomalie), senzaVuoti(base.anomalie));
});
prova("una cessazione senza preavviso o di tipo sconosciuto si dichiara", () => {
  const r = riscritti((x) => (x.tipo_cessazione ? { ...x, tipo_cessazione: "Dimissioni per giusta causa" } : x));
  assert.ok(!r.anomalie.some((a) => ["C14", "C23"].includes(a.controllo)));
  assert.ok(r.saltati.C14.tipo > 0);
});
prova("una data di uscita illeggibile non fa passare chi lascia per uno che resta", () => {
  const r = riscritti((x) => (x.data_cessazione ? { ...x, data_cessazione: "fine mese" } : x)), prima = new Set(senzaVuoti(base.anomalie));
  assert.deepEqual(senzaVuoti(r.anomalie).filter((k) => !prima.has(k)), []);
  assert.ok(r.saltati.C20["valore:data_cessazione"] > 0 && r.saltati.C11["valore:data_cessazione"] > 0);
});
prova("un F24 senza cliente non si confronta con il cliente sbagliato", () => {
  const senza = F24.map((f) => ({ ...f, cliente: "" }));
  assert.equal(riscritti((x) => x, senza).saltati.C08.f24_cliente, senza.length);
  const uno = settembre.filter((r) => r.cliente === "A"), suo = senza.filter((_, i) => F24[i].cliente === "A");
  assert.deepEqual(esegui(uno, [], suo, ccnl, cfg).anomalie.filter((a) => a.controllo === "C08").length, base.anomalie.filter((a) => a.controllo === "C08" && a.cliente === "A").length);
});
prova("una colonna tutta vuota è come se mancasse", () => {
  assert.deepEqual(colonneVuote([{ part_time: "", quota_tfr: "", evento: "", netto: "" }, { part_time: "1", quota_tfr: " ", evento: "", netto: 0 }]), ["quota_tfr"]);
});
prova("numeri e date scritti in un formato diverso dal resto del file", () => {
  for (const [s, virgola, n] of [["1234.56", true, 1234.56], ["1.234,56", false, 1234.56], ["1.234", true, 1234], ["1.234", false, 1.234], ["1,234.50", false, 1234.5],
    ["(12,50)", true, -12.5], ["−12,50", true, -12.5], ["12,50-", true, -12.5], ["1.0000", true, 1]]) assert.equal(numero(s, virgola), n, s);
  assert.throws(() => numero("n.d.", true));
  assert.deepEqual(["01/09/26", "1.9.1998", "10/02/98", "20260901"].map(data), ["2026-09-01", "1998-09-01", "1998-02-10", "2026-09-01"]);
  assert.throws(() => data("31/02/26"));
});
prova("una colonna si legge tutta insieme, e due colonne con lo stesso nome restano due", () => {
  const f = parseCsv("matricola;data_assunzione;ore;ore\n1;03/04/2026;37.5;1\n2;03/31/2026;1.250;2\n", CAMPI_CEDOLINI, { loose: true });
  assert.deepEqual(f.headers, ["matricola", "data_assunzione", "ore", "ore (2)"]);
  assert.deepEqual(normalizza(f.rows, f.decimalComma).map((r) => r.data_assunzione), ["2026-03-04", "2026-03-31"]);
  assert.deepEqual(normalizza([{ matricola: "1", netto: "1.234" }, { matricola: "2", netto: "980.5" }], true).map((r) => r.netto), [1.234, 980.5]);
});
const testo = ["Studio Paghe Rossi, Milano", "", "Matricola;Livello;Netto in busta", "7;4;1.234,56"].join("\r\n");
prova("un titolo sopra le colonne, in un CSV", () => {
  const f = parseCsv(testo, CAMPI_CEDOLINI);
  assert.deepEqual([f.headers, f.rows, f.decimalComma], [["Matricola", "Livello", "Netto in busta"], [{ Matricola: "7", Livello: "4", "Netto in busta": "1.234,56" }], true]);
});
const cartella = writeXlsx([{ name: "Copertina", rows: [["Studio Paghe Rossi"], ["settembre 2026"]] },
  { name: "Cedolini", rows: [["Cedolini di settembre"], [], ["Matricola", "Livello", "Netto in busta"], ["7", "4", 1234.5]] }]);
const letta = await readTable(new File([cartella], "export.xlsx"), { fields: CAMPI_CEDOLINI });
prova("una copertina e un titolo prima delle colonne, in Excel", () => {
  assert.deepEqual([letta.sheet, letta.headers, letta.rows.length], ["Cedolini", ["Matricola", "Livello", "Netto in busta"], 1]);
});
const memoria = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; }, m }; };
prova("il lavoro si ritrova, si riapre se gli importi cambiano, conta le segnalazioni risolte", () => {
  const storage = memoria(), apri = () => apriLavoro({ storage, contratti: CONTRATTI });
  const [a, b] = base.anomalie;
  let l = apri();
  assert.deepEqual(l.registraGiro("2026-09", ["A", "B", "C", "D", "E", "F"], base.anomalie), { rifatto: false, risolte: 0 });
  l.segna("2026-09", a, { stato: "accettata", nota: "accordo individuale" }); l.salva();
  l = apri();
  assert.deepEqual(l.stato("2026-09", a), { stato: "accettata", nota: "accordo individuale", riaperta: false });
  assert.equal(l.stato("2026-09", { ...a, trovato: 1 }).riaperta, true);
  assert.equal(l.stato("2026-10", a).stato, "vedere");
  assert.deepEqual(l.registraGiro("2026-09", [b.cliente], base.anomalie.filter((x) => x !== b)), { rifatto: true, risolte: 1 });
  const altro = apriLavoro({ storage: memoria(), contratti: CONTRATTI });
  altro.importa(l.esporta());
  assert.equal(altro.stato("2026-09", a).nota, "accordo individuale");
  l.cancella();
  assert.ok(l.vuoto() && Object.keys(storage.m).length === 0);
});
prova("un file di lavoro sbagliato non entra", () => {
  const l = apriLavoro({ storage: memoria(), contratti: CONTRATTI });
  assert.throws(() => l.importa("{}"));
  l.importa(JSON.stringify({ versione: 1, clienti: { X: { ccnl: "inventato" }, __proto__: 1 }, segnalazioni: { k: { stato: "boh" } }, giri: { ieri: [] } }));
  assert.ok(l.vuoto());
});
prova("nel lavoro salvato non finiscono codici fiscali", () => {
  const storage = memoria(), l = apriLavoro({ storage, contratti: CONTRATTI });
  l.registraGiro("2026-09", ["A", "B"], base.anomalie);
  base.anomalie.forEach((a) => l.segna("2026-09", a, { stato: "correggere" })); l.salva();
  assert.ok(!/[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]/.test(JSON.stringify(storage.m)));
});
prova("un CSV di Excel nella codifica del computer tiene gli accenti, e i tabulatori separano", () => {
  const byte = (t, c) => new Uint8Array(Buffer.from(t, c));
  assert.equal(decodeText(byte("Indennità", "latin1")), "Indennità");
  assert.equal(decodeText(byte("Indennità", "utf8")), "Indennità");
  assert.equal(decodeText(new Uint8Array([0x57, 0x79, 0x70, 0xb3, 0x61, 0x74, 0x61])), "Wypłata");
  const f = parseCsv("Paghe, settembre\nmatricola\tindennità preavviso\n1\t1.234,50\n", CAMPI_CEDOLINI);
  assert.deepEqual([f.headers.length, f.rows.length, f.decimalComma], [2, 1, true]);
  assert.ok(matchColumns(f.headers, CAMPI_CEDOLINI).mapping.indennita_preavviso);
});
console.log(`${fatti} prove sui moduli della pagina`);
