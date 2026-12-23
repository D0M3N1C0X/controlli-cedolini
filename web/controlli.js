// I ventitré controlli nel browser: gemello riga per riga di src/controlli.py e src/regole.py.
// tests/js/check_controlli.mjs li fa girare sui dati di casi preparati in Python
// (tests/fixtures/js_vectors.json) e la CI fallisce alla prima differenza.

export const CONTROLLI = {
  C01: ["Minimo tabellare", "alta"], C02: ["Scatti di anzianità", "alta"], C03: ["Contributi INPS", "alta"],
  C04: ["Quota TFR", "media"], C05: ["Residuo ferie", "media"], C06: ["Quadratura", "alta"],
  C07: ["Variazione del netto", "media"], C08: ["Riconciliazione F24", "alta"], C09: ["Codice fiscale", "alta"],
  C10: ["Anagrafica", "alta"], C11: ["Ratei 13ª e 14ª", "media"],
  C12: ["Tredicesima e quattordicesima pagate", "alta"], C13: ["Ferie non godute", "alta"], C14: ["Preavviso", "alta"],
  C15: ["Indennità di malattia INPS", "alta"], C16: ["Carenza di malattia", "media"],
  C17: ["Indennità di maternità INPS", "alta"], C18: ["Permessi ROL ed ex festività", "media"],
  C19: ["TFR liquidato", "alta"], C20: ["IRPEF del mese", "alta"], C21: ["Conguaglio IRPEF alla cessazione", "alta"],
  C22: ["Integrazione del datore di lavoro", "alta"],
  C23: ["Indennità sostitutiva del preavviso", "alta"],
};

const ANAGRAFICA = ["livello", "part_time", "superminimo", "data_assunzione"];
// come _fmt in Python: i numeri nel formato più corto ("%g"), il resto come testo
const fmtValore = (v) => (typeof v === "number" ? String(Number(v.toPrecision(6))) : String(v));

// ---- Arrotondamenti -------------------------------------------------------------------------
// ROUND di Excel: 15 cifre significative, poi metà per eccesso (come regole.centesimi in Python).
// Imponibile contributivo all'unità di euro, metà per eccesso (come regole.euro in Python).
export function euro(x) {
  const v = Number(Number(x).toPrecision(15));
  return Math.sign(v) * Math.floor(Math.abs(v) + 0.5);
}

export function centesimi(x) {
  if (!Number.isFinite(x)) return NaN;                   // una colonna che manca: chi la usa non fa il controllo
  const s = Number(x).toPrecision(15);
  const neg = s.startsWith("-");
  const [int, frac = ""] = (neg ? s.slice(1) : s).split("e")[0].split(".");
  if (s.includes("e")) return Math.round(Number(x) * 100) / 100;      // numeri enormi o minuscoli
  const f = (frac + "000").slice(0, 3);
  let cents = BigInt(int + f.slice(0, 2));
  if (Number(f[2]) >= 5) cents += 1n;
  const v = Number(cents) / 100;
  return neg ? -v : v;
}
// ROUND di Excel con `cifre` decimali (come regole.arrotonda in Python)
export function arrotonda(x, cifre) {
  if (!Number.isFinite(x)) return NaN;
  const s = Number(x).toPrecision(15);
  if (s.includes("e")) return Math.round(Number(x) * 10 ** cifre) / 10 ** cifre;
  const neg = s.startsWith("-");
  const [int, frac = ""] = (neg ? s.slice(1) : s).split(".");
  const f = (frac + "0".repeat(cifre + 1)).slice(0, cifre + 1);
  let n = BigInt(int + f.slice(0, cifre));
  if (Number(f[cifre]) >= 5) n += 1n;
  const v = Number(n) / 10 ** cifre;
  return neg ? -v : v;
}
// round di pandas/numpy: metà al pari, sul valore binario moltiplicato
function rint(v) {
  const r = Math.round(v);
  return Math.abs(v - Math.trunc(v)) === 0.5 ? 2 * Math.round(v / 2) : r;
}
export const round4 = (x) => rint(x * 10000) / 10000;

// ---- Codice fiscale (DM 23 dicembre 1976) ------------------------------------------------------
const DISPARI = {};
const ODD = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];
"0123456789".split("").forEach((c, i) => { DISPARI[c] = ODD[i]; });
"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((c, i) => { DISPARI[c] = ODD[i]; });
const PARI = {};
"0123456789".split("").forEach((c, i) => { PARI[c] = i; });
"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((c, i) => { PARI[c] = i; });

export function cfValido(cf) {
  cf = String(cf).trim().toUpperCase();
  if (cf.length !== 16 || !/^[A-Z0-9]{15}[A-Z]$/.test(cf)) return false;
  let s = 0;
  for (let i = 0; i < 15; i++) s += i % 2 === 0 ? DISPARI[cf[i]] : PARI[cf[i]];
  return String.fromCharCode(65 + (s % 26)) === cf[15];
}

// ---- Regole ---------------------------------------------------------------------------------
export function scattiMaturati(assunzione, mese, cfg) {
  const [y0, m0] = assunzione.split("-").map(Number);
  const [y, m] = mese.split("-").map(Number);
  let n = 0;
  for (let k = 1; k <= cfg.scatti_max; k++) {
    const ty = y0 + cfg.scatti_anni * k;
    if (y > ty || (y === ty && m > m0)) n = k;
  }
  return n;
}

// Dodicesimi di tredicesima (da gennaio) e quattordicesima (da luglio) fino al mese del cedolino compreso: il mese
// di assunzione conta se ha almeno cfg.giorni_mese_intero giorni di servizio (come regole.dodicesimi in Python).
export function dodicesimi(assunzione, mese, inizioAnno, inizioMese, cfg) {
  const [ya, ma, da] = assunzione.split("-").map(Number);
  const [y, m] = mese.split("-").map(Number);
  const daInizio = ya < inizioAnno || (ya === inizioAnno && (ma < inizioMese || (ma === inizioMese && da === 1)));
  if (daInizio) return (y - inizioAnno) * 12 + m - inizioMese + 1;
  const giorni = new Date(Date.UTC(ya, ma, 0)).getUTCDate() - da + 1;
  return (y - ya) * 12 + m - ma + (giorni >= cfg.giorni_mese_intero ? 1 : 0);
}

export function ratei(assunzione, mese, cfg) {
  const [y, m] = mese.split("-").map(Number);
  // senza quattordicesima (Metalmeccanico) i suoi dodicesimi sono zero
  return [dodicesimi(assunzione, mese, y, 1, cfg),
    cfg.mensilita >= 14 ? dodicesimi(assunzione, mese, m >= 7 ? y : y - 1, 7, cfg) : 0];
}

// Mesi di servizio da `inizio` alla data di cessazione: il primo e l'ultimo mese contano se hanno almeno
// cfg.giorni_mese_intero giorni (come regole.dodicesimi_alla_cessazione in Python). Date ISO.
const giorno = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export function dodicesimiAllaCessazione(assunzione, cessazione, inizio, cfg) {
  const da = assunzione > inizio ? assunzione : inizio;
  if (cessazione < da) return 0;
  const [y0, m0, d0] = da.split("-").map(Number);
  const [y1, m1, d1] = cessazione.split("-").map(Number);
  const gm = cfg.giorni_mese_intero;
  if (y0 === y1 && m0 === m1) return (giorno(cessazione) - giorno(da)) / 86400000 + 1 >= gm ? 1 : 0;
  const f1 = new Date(Date.UTC(y0, m0, 0)).getUTCDate() - d0 + 1, f2 = d1;
  const mezzo = (y1 - y0) * 12 + m1 - m0 - 1;
  // Turismo: se il primo e l'ultimo mese sono parziali, le frazioni si sommano (un dodicesimo ogni 30 giorni)
  if (cfg.somma_frazioni && d0 > 1 && d1 < new Date(Date.UTC(y1, m1, 0)).getUTCDate())
    return mezzo + Math.floor((f1 + f2) / 30) + ((f1 + f2) % 30 >= gm ? 1 : 0);
  return mezzo + (f1 >= gm ? 1 : 0) + (f2 >= gm ? 1 : 0);
}
// I dodicesimi di una quattordicesima pagata a chi resta: da luglio in poi, quelli del periodo chiuso il 30 giugno
// (come regole.dodicesimi_14_pagata in Python).
export function dodicesimi14Pagata(assunzione, mese, cfg) {
  const [y, m] = mese.split("-").map(Number);
  if (m < 7) return ratei(assunzione, mese, cfg)[1];
  return dodicesimiAllaCessazione(assunzione, `${y}-06-30`, `${y - 1}-07-01`, cfg);
}
export const inizio13 = (iso) => `${iso.slice(0, 4)}-01-01`;
export const inizio14 = (iso) => { const y = Number(iso.slice(0, 4)); return `${Number(iso.slice(5, 7)) >= 7 ? y : y - 1}-07-01`; };

export function anniDiServizio(assunzione, al) {
  const [ya, ma, da] = assunzione.split("-").map(Number);
  const [y, m, d] = al.split("-").map(Number);
  return y - ya - (m < ma || (m === ma && d < da) ? 1 : 0);
}

// ---- Contributi, assenze, permessi e TFR (F14-F23) ------------------------------------------------------
// La posizione INPS di un cliente: dai parametri dell'esempio, o i valori scritti nella pagina.
export const posizione = (cliente, cfg) => cfg.posizioni[cliente]
  ?? { media_semestre: cfg.media_default, dipendenti: cfg.dipendenti_default, ccnl: cfg.ccnl_default ?? "terziario",
    fis: true };
// Le regole del CCNL del cliente sopra i parametri comuni (come regole.regola in Python): ogni funzione che riceve
// questo oggetto applica il contratto giusto.
const REGOLE = new WeakMap();
export function regoleDi(cliente, cfg) {
  const k = posizione(cliente, cfg).ccnl ?? cfg.ccnl_default ?? "terziario";
  let per = REGOLE.get(cfg);
  if (!per) REGOLE.set(cfg, per = {});
  return (per[k] ||= { ...cfg, ...cfg.regole[k], ccnl: k });
}
export function aliquotaDipendente(media, cfg, fis = true) {
  const cigs = media > cfg.cigs_soglia ? cfg.cigs : 0;
  const quota = fis ? (media <= cfg.fis_soglia ? cfg.fis_fino_a_5 : cfg.fis_oltre_5) : 0;
  return cfg.aliquota + cigs + quota / cfg.fis_quota;
}
export function contributi(lordo, media, cfg, fis = true) {
  const imponibile = euro(lordo);
  return centesimi(imponibile * aliquotaDipendente(media, cfg, fis) + Math.max(0, imponibile - cfg.prima_fascia) * cfg.aggiuntiva);
}
const contributiCliente = (x, cliente, cfg) => {
  const p = posizione(cliente, cfg);
  return contributi(x, p.media_semestre, cfg, p.fis ?? true);
};
// la retribuzione di un anno, base di TFR e indennità: nel Turismo la quattordicesima senza gli scatti
export const retribuzioneAnnua = (mensile, scatti, cfg) => mensile * cfg.mensilita - (cfg.quattordicesima_senza_scatti ? scatti : 0);
export function ferieAnnue(cfg, anni) {
  let g = 0;
  for (const [da, v] of cfg.ferie) if (anni >= da) g = v;
  return g;
}
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const piuGiorni = (d, n) => iso(giorno(d) + n * DAY);
const primoDelMese = (mese) => `${mese}-01`;
const ultimoDelMese = (mese) => { const [y, m] = mese.split("-").map(Number); return iso(Date.UTC(y, m, 0)); };
const sovrapposti = (da, a, inizio, fine) => {
  const x = da > inizio ? da : inizio, y = a < fine ? a : fine;
  return Math.max(0, (giorno(y) - giorno(x)) / DAY + 1);
};
export const rmgg = (base, cfg, scatti = 0) => centesimi(retribuzioneAnnua(base, scatti, cfg) / 12 / cfg.divisore_rmgg);
export function giorniMalattia(dal, al, mese, cfg) {
  const inizio = dal > primoDelMese(mese) ? dal : primoDelMese(mese);
  const fine = al < ultimoDelMese(mese) ? al : ultimoDelMese(mese);
  const k = (n) => piuGiorni(dal, n - 1);
  return [sovrapposti(dal, k(cfg.carenza), inizio, fine), sovrapposti(k(cfg.carenza + 1), k(cfg.f1), inizio, fine),
    sovrapposti(k(cfg.f1 + 1), k(cfg.f2), inizio, fine)];
}
// gli impiegati dell'industria non hanno l'indennità INPS (malattia_inps falso): zero
export function indennitaMalattia(base, dal, al, mese, cfg, scatti = 0) {
  if (!cfg.malattia_inps) return 0;
  const [, n50, n66] = giorniMalattia(dal, al, mese, cfg);
  const g = rmgg(base, cfg, scatti);
  return centesimi(g * cfg.p1 * n50 + g * cfg.p2 * n66);
}
// la quota dei primi 3 giorni che paga il datore di lavoro, con la regola del CCNL (come regole.carenza_percentuale)
export function carenzaPercentuale(n, esente, cfg, durata = 0) {
  const regola = cfg.regola_carenza ?? "terziario";
  if (regola === "turismo") return durata > cfg.carenza_turismo_durata ? 1 : 0;
  if (esente || regola === "logistica") return 1;
  if (regola === "metalmeccanico") {
    const m = cfg.carenza_metalmeccanico;
    if (durata > m.durata_max || n < m.dal_evento) return 1;
    return m.quote[Math.min(n - m.dal_evento, m.quote.length - 1)];
  }
  return n >= 1 && n <= cfg.carenza_percentuali.length ? cfg.carenza_percentuali[n - 1] : 0;
}
export const indennitaMaternita = (base, dal, al, mese, cfg, scatti = 0) =>
  centesimi(rmgg(base, cfg, scatti) * cfg.maternita * sovrapposti(dal, al, primoDelMese(mese), ultimoDelMese(mese)));
export function permessiMese(assunzione, mese, dipendenti, partTime, cfg) {
  const rol = dipendenti > cfg.rol_soglia ? cfg.rol_oltre_15 : cfg.rol_fino_a_15;
  let quota = 1;
  if (cfg.rol_nuovi_assunti && assunzione > cfg.rol_nuovi_assunti) {
    const anni = anniDiServizio(assunzione, ultimoDelMese(mese));
    quota = anni < 2 ? 0 : anni < 4 ? 0.5 : 1;
  }
  return round4((rol * quota + cfg.ex_festivita) / 12 * partTime);
}
export function coefficienteTfr(cessazione, cfg) {
  const [y, mo, d] = cessazione.split("-").map(Number);
  const m = d >= 15 ? mo : mo - 1;
  if (m === 0) return 0;
  const foi = cfg.foi_mesi[`${y}-${String(m).padStart(2, "0")}`];
  if (foi == null) return null;
  const variazione = (foi * cfg.foi_raccordo / cfg.foi_dicembre - 1) * 100;
  return arrotonda(cfg.tfr_fisso * m / 12 + cfg.tfr_quota * variazione, 6);
}
export function tfrLiquidato(fondo, quote, imponibile, cessazione, cfg) {
  const c = coefficienteTfr(cessazione, cfg);
  if (c == null) return null;
  const riv = centesimi(fondo * c / 100);
  return centesimi(fondo + riv - centesimi(riv * cfg.imposta_tfr) + quote - centesimi(imponibile * cfg.contributo_tfr));
}

// ---- IRPEF 2026 (come regole.imposta_lorda e seguenti; F24-F29) ------------------------------------------
// scaglioni: [[limite, aliquota], ..., [null, aliquota]]; con periodi = 12 i limiti annui sono ragguagliati al mese
export function impostaLorda(reddito, periodi, cfg, scaglioni = cfg.scaglioni_irpef) {
  let imposta = 0, sotto = 0;
  for (const [limite, aliquota] of scaglioni) {
    const tetto = limite == null ? reddito : Math.min(reddito, limite / periodi);
    if (tetto > sotto) imposta += (tetto - sotto) * aliquota;
    if (limite == null || reddito <= limite / periodi) break;
    sotto = limite / periodi;
  }
  return imposta;
}
export function detrazioneLavoro(reddito, cfg) {
  const d = cfg.detrazione_lavoro, [s1, s2, s3] = d.soglie;
  let base;
  if (reddito <= s1) base = d.base;
  else if (reddito <= s2) base = d.fascia2 + d.fascia2_extra * arrotonda((s2 - reddito) / (s2 - s1), cfg.decimali_rapporto);
  else if (reddito <= s3) base = d.fascia2 * arrotonda((s3 - reddito) / (s3 - s2), cfg.decimali_rapporto);
  else base = 0;
  const [lo, hi] = d.bonus_65_soglie;
  return base + (lo < reddito && reddito <= hi ? d.bonus_65 : 0);
}
export function detrazioneCuneo(reddito, cfg) {
  const d = cfg.cuneo_detrazione, [s1, s2, s3] = d.soglie;
  if (s1 < reddito && reddito <= s2) return d.importo;
  if (s2 < reddito && reddito <= s3) return d.importo * arrotonda((s3 - reddito) / (s3 - s2), cfg.decimali_rapporto);
  return 0;
}
export function percentualeCuneo(redditoAnnuo, cfg) {
  for (const [limite, p] of cfg.cuneo_somma_fasce) if (limite == null || redditoAnnuo <= limite) return p;
  return 0;
}
export function trattamentoIntegrativo(reddito, lorda, detrazione, frazione, cfg) {
  const t = cfg.trattamento_integrativo, tetto = t.importo * frazione;
  if (reddito <= t.soglia) return lorda > detrazione - t.riduzione_capienza * frazione ? tetto : 0;
  if (reddito <= t.soglia_alta && detrazione > lorda) return Math.min(tetto, detrazione - lorda);
  return 0;
}
export function irpefMese(imponibile, cfg) {
  const annuo = imponibile * cfg.mensilita;
  const lorda = impostaLorda(imponibile, 12, cfg), det = detrazioneLavoro(annuo, cfg);
  return { irpef: centesimi(Math.max(0, lorda - det / 12 - detrazioneCuneo(annuo, cfg) / 12)),
    bonus_cuneo: annuo <= cfg.cuneo_somma_soglia ? centesimi(imponibile * percentualeCuneo(annuo, cfg)) : 0,
    trattamento_integrativo: centesimi(trattamentoIntegrativo(annuo, impostaLorda(annuo, 1, cfg), det, 1, cfg) / 12) };
}
export function conguaglioCessazione(imp, giorni, ritenutePrec, cuneoPrec, tiPrec, cfg) {
  const frazione = giorni / cfg.giorni_anno;
  const lorda = impostaLorda(imp, 1, cfg);
  let det = detrazioneLavoro(imp, cfg) * frazione;
  if (imp <= cfg.detrazione_lavoro.soglie[0]) det = Math.max(det, cfg.detrazione_lavoro.minimo);
  const netta = centesimi(Math.max(0, lorda - det - detrazioneCuneo(imp, cfg) * frazione));
  const annuo = imp * cfg.giorni_anno / giorni;
  const somma = imp <= cfg.cuneo_somma_soglia ? centesimi(imp * percentualeCuneo(annuo, cfg)) : 0;
  const ti = centesimi(trattamentoIntegrativo(imp, lorda, det, frazione, cfg));
  return { irpef: centesimi(netta - ritenutePrec), bonus_cuneo: centesimi(somma - cuneoPrec),
    trattamento_integrativo: centesimi(ti - tiPrec), imposta_netta: netta };
}
const FISCO = ["bonus_cuneo", "trattamento_integrativo"];

// ---- Il mese con un'assenza: integrazione del datore di lavoro (C22, come in regole.py) ----------------------
const giorniDelMese = (mese) => Number(ultimoDelMese(mese).slice(8, 10));
// sul lordo (Metalmeccanico, Logistica): INPS più integrazione arrivano alla quota garantita dei giorni dopo la carenza
export function integrazioneLorda(mensile, inps, dal, al, mese, cfg) {
  const g = cfg.integrazione;
  if (!g || g.base !== "lordo") return null;
  const [, n1, n2] = giorniMalattia(dal, al, mese, cfg);
  const [q1, q2] = g.quote;
  return centesimi(Math.max(0, mensile * (n1 * q1 + n2 * q2) / giorniDelMese(mese) - inps));
}
// il netto di un mese senza assenze, prima delle altre trattenute
export function nettoNormale(mensile, cliente, cfg) {
  const imponibile = centesimi(mensile - contributiCliente(mensile, cliente, cfg));
  const f = irpefMese(imponibile, cfg);
  return centesimi(imponibile - f.irpef + f.bonus_cuneo + f.trattamento_integrativo);
}
// sul netto (Terziario): la parte del netto normale che il mese con l'assenza deve almeno dare
export function quotaNettoGarantita(mese, cfg, malattia = null, quotaCarenza = 0) {
  const G = giorniDelMese(mese);
  if (!malattia) return cfg.maternita_netto ? G / G : null;      // la maternità, dove il CCNL la integra al 100%
  const g = cfg.integrazione;
  if (!g || g.base !== "netto") return null;
  const [n0, n1, n2] = giorniMalattia(malattia[0], malattia[1], mese, cfg);
  const [q1, q2] = g.quote;
  return (G - sovrapposti(malattia[0], malattia[1], primoDelMese(mese), ultimoDelMese(mese)) + n0 * quotaCarenza
    + n1 * q1 + n2 * q2) / G;
}
const CONGUAGLIO = ["imponibile_fiscale_anno", "giorni_lavoro_anno", "ritenute_anno_prec", "cuneo_anno_prec", "ti_anno_prec"];

// Giorni di preavviso del CCNL: fino a 5 anni di servizio, dal 6° al 10°, oltre il 10° (F13).
// I mesi dei CCNL sono contati 30 giorni (D29).
export function preavvisoMinimo(tipo, livello, assunzione, cessazione, cfg) {
  const anni = anniDiServizio(assunzione, cessazione);
  return cfg.preavviso[tipo][livello][anni < 5 ? 0 : anni < 10 ? 1 : 2];
}

// Indennità sostitutiva per i giorni di preavviso non dati (C23, F42, D39): retribuzione dell'anno / 12 / 30 per
// giorno mancante, + nel licenziamento, - nelle dimissioni (come indennita_preavviso in regole.py)
export function indennitaPreavviso(tipo, livello, assunzione, cessazione, giorni, mensile, scatti, cfg) {
  const mancano = Math.max(0, preavvisoMinimo(tipo, livello, assunzione, cessazione, cfg) - giorni);
  const importo = centesimi(mancano * (retribuzioneAnnua(mensile, scatti, cfg) / 12 / 30));
  return tipo === "licenziamento" ? importo : -importo;
}

// ---- Il mese: quale tranche vale, e quali regole coprono il mese ----------------------------------------------
// Le tranche di un CCNL sono le colonne della sua tabella con lo stesso nome e una data (minimo_2025_11): vale l'ultima
// già cominciata (come regole.colonna_in_vigore in Python).
function tranche(tabella, cfg) {
  const prefisso = cfg.colonna_minimo.replace(/_\d{4}_\d{2}$/, "");
  const riga = Object.values(tabella)[0] || {};
  return Object.keys(riga).filter((c) => new RegExp(`^${prefisso}_\\d{4}_\\d{2}$`).test(c)).sort()
    .map((c) => ({ colonna: c, dal: c.slice(-7).replace("_", "-") }));
}
export function minimoInVigore(tabella, mese, cfg) {
  const t = tranche(tabella, cfg), iniziate = t.filter((x) => x.dal <= mese);
  return { ...(iniziate.at(-1) ?? t[0]), coperto: iniziate.length > 0, prossima: t.find((x) => x.dal > mese) ?? null };
}
const nelPeriodo = (mese, [dal, al]) => dal <= mese && mese <= al;
export const fiscoCoperto = (cfg) => nelPeriodo(cfg.mese, cfg.mesi_fisco);
export const fasciaCoperta = (cfg) => nelPeriodo(cfg.mese, cfg.mesi_prima_fascia);

// ---- Cosa serve a ogni controllo (D41) ------------------------------------------------------------------------
// Le colonne senza cui un controllo non si fa. Un export raramente le ha tutte: chi manca fa saltare solo i controlli
// che la usano, e `svolti` e `saltati` dicono su quanti cedolini un controllo è stato fatto, o perché no.
export const SERVE = {
  C01: ["livello", "part_time", "tabellare"], C02: ["livello", "part_time", "data_assunzione", "scatti"],
  C03: ["lordo", "contributi_inps"], C04: ["tabellare", "scatti", "superminimo", "quota_tfr"],
  C05: ["ferie_residuo", "ferie_godute", "data_assunzione"],
  C06: ["tabellare", "scatti", "superminimo", "straordinari", "lordo", "contributi_inps", "irpef", "altre_trattenute", "netto"],
  C07: ["netto"], C08: ["irpef", "contributi_inps"], C09: ["codice_fiscale"], C10: ["livello", "part_time", "superminimo", "data_assunzione"],
  C11: ["data_assunzione", "ratei_13", "ratei_14"], C12: ["data_assunzione", "tabellare", "scatti", "superminimo"],
  C13: ["tabellare", "scatti", "superminimo", "ferie_residuo", "ferie_liquidate", "data_cessazione"],
  C14: ["livello", "data_assunzione", "data_cessazione", "tipo_cessazione", "preavviso_giorni", "indennita_preavviso"],
  C15: ["tabellare", "scatti", "superminimo", "malattia_dal", "malattia_al", "malattia_inps"],
  C16: ["malattia_dal", "malattia_al", "malattia_evento_n", "malattia_carenza"],
  C17: ["tabellare", "scatti", "superminimo", "maternita_dal", "maternita_al", "maternita_inps"],
  C18: ["data_assunzione", "part_time", "permessi_residuo"],
  C19: ["data_cessazione", "fondo_tfr_prec", "tfr_quote_anno", "imponibile_anno", "tfr_liquidato"],
  C20: ["imponibile_irpef", "irpef", "bonus_cuneo", "trattamento_integrativo"],
  C21: ["data_cessazione", "irpef", "bonus_cuneo", "trattamento_integrativo", "imponibile_fiscale_anno", "giorni_lavoro_anno",
    "ritenute_anno_prec", "cuneo_anno_prec", "ti_anno_prec"],
  C22: ["tabellare", "scatti", "superminimo", "netto", "altre_trattenute", "assenza_trattenuta"],
  C23: ["livello", "data_assunzione", "data_cessazione", "tipo_cessazione", "preavviso_giorni", "tabellare", "scatti",
    "superminimo", "indennita_preavviso"],
};
// Le regole sono lette per gli impiegati (D30). Se il file dice la qualifica, i controlli che per un operaio o un
// apprendista hanno un'altra regola non si fanno, invece di segnalare un cedolino giusto (D42).
const FUORI = {
  operaio: (cfg) => ["C15", "C17", "C22", ...(cfg.ccnl === "logistica" ? ["C14", "C23"] : [])],
  apprendista: () => ["C01", "C02", "C03", "C22"],
};
export function qualifica(v) {
  const s = String(v ?? "").trim().toLowerCase();
  return /^(oper|op$|ope$|o$)/.test(s) ? "operaio" : /^(appr|app$|ap$)/.test(s) ? "apprendista" : null;
}

// Il tipo di cessazione come lo scrivono i software: "Dimissioni volontarie", "Licenziamento per GMO". Senza preavviso
// (giusta causa, periodo di prova, fine del contratto) o con un nome sconosciuto: null, e C14 e C23 lo dichiarano.
export function tipoCessazione(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (/giusta causa|disciplinar|prova/.test(s)) return null;
  return /^dimission/.test(s) ? "dimissioni" : /^licenziament/.test(s) ? "licenziamento" : null;
}
// Il livello com'è scritto nella tabella del CCNL, senza badare alle maiuscole: "quadri", "3s", "qa".
export function livelloIn(tabella, livello) {
  if (!tabella || Object.hasOwn(tabella, livello)) return livello;
  const s = String(livello ?? "").toLowerCase();
  return Object.keys(tabella).find((k) => k.toLowerCase() === s) ?? livello;
}

// ---- Controlli --------------------------------------------------------------------------------
// righe: oggetti con i campi di data/cedolini.csv, già convertiti in numeri e date ISO.
export function esegui(mese, prec, f24, ccnl, cfg) {
  // due clienti possono avere la stessa matricola: il mese prima si cerca con il cliente
  const chiave = (r) => `${r.cliente}\u0001${r.matricola}`;
  const prevBy = new Map(prec.map((r) => [chiave(r), r]));
  const out = [];
  const assenti = new Set(cfg.colonne_assenti ?? []);
  const svolti = Object.fromEntries(Object.keys(CONTROLLI).map((k) => [k, 0]));
  const saltati = {};
  const salta = (codice, motivo) => { const m = (saltati[codice] ||= {}); m[motivo] = (m[motivo] || 0) + 1; return false; };
  // il controllo si può fare su questo cedolino? Se sì lo conta, se no scrive perché
  function si_puo(r, codice, regole, serve = SERVE[codice]) {
    const manca = serve.find((k) => assenti.has(k));
    if (manca) return salta(codice, `colonna:${manca}`);
    const rotto = serve.find((k) => r.illeggibili?.includes(k));
    if (rotto) return salta(codice, `valore:${rotto}`);
    const q = qualifica(r.qualifica);
    if (q && FUORI[q](regole).includes(codice)) return salta(codice, `qualifica:${q}`);
    svolti[codice]++;
    return true;
  }
  const segnala = (r, codice, atteso, trovato) => out.push({
    matricola: r.matricola, cliente: r.cliente, controllo: codice, voce: CONTROLLI[codice][0],
    atteso, trovato, differenza: typeof atteso === "number" && typeof trovato === "number" ? trovato - atteso : null,
    priorita: CONTROLLI[codice][1] });
  // C12-C14: le voci pagate a dicembre o alla cessazione, quando il cedolino le riporta (come _cessazione in Python)
  function cessazione(r, cfg) {
    const mensile = centesimi(r.tabellare + r.scatti + r.superminimo);
    if (r.illeggibili?.includes("data_cessazione")) {
      for (const k of ["C12", "C13", "C14", "C19"]) salta(k, "valore:data_cessazione");
      return;
    }
    const ces = vuoto(r.data_cessazione) ? null : String(r.data_cessazione);
    const base14 = cfg.quattordicesima_senza_scatti ? centesimi(mensile - r.scatti) : mensile;
    const paga = !vuoto(r.tredicesima) || !vuoto(r.quattordicesima);
    if (paga && si_puo(r, "C12", cfg)) for (const [voce, inizio, k, base] of [["tredicesima", inizio13, 0, mensile], ["quattordicesima", inizio14, 1, base14]]) {
      if (vuoto(r[voce])) continue;
      let n = ces ? dodicesimiAllaCessazione(r.data_assunzione, ces, inizio(ces), cfg)
        : k === 0 ? ratei(r.data_assunzione, cfg.mese, cfg)[0] : dodicesimi14Pagata(r.data_assunzione, cfg.mese, cfg);
      if (k === 1 && cfg.mensilita < 14) n = 0;
      const atteso = centesimi(base * n / 12), trovato = Number(r[voce]);
      if (Math.abs(trovato - atteso) > cfg.tolleranza) { segnala(r, "C12", atteso, trovato); break; }
    }
    if (!ces) return;
    if (!vuoto(r.ferie_liquidate) && si_puo(r, "C13", cfg)) {
      const atteso = centesimi(mensile / cfg.divisore_giornaliero * r.ferie_residuo), trovato = Number(r.ferie_liquidate);
      if (Math.abs(trovato - atteso) > cfg.tolleranza) segnala(r, "C13", atteso, trovato);
    }
    const tipo = tipoCessazione(r.tipo_cessazione);
    const recesso = vuoto(r.indennita_preavviso) ? "C14" : "C23";
    if (!tipo && !vuoto(r.tipo_cessazione)) salta(recesso, "tipo");
    else if (tipo && vuoto(r.preavviso_giorni) && !assenti.has("preavviso_giorni")) salta(recesso, "colonna:preavviso_giorni");
    if (tipo && !vuoto(r.preavviso_giorni)
      && (Object.hasOwn(cfg.preavviso[tipo], String(r.livello)) || salta(recesso, "livello")) && si_puo(r, recesso, cfg)) {
      const minimo = preavvisoMinimo(tipo, String(r.livello), r.data_assunzione, ces, cfg);
      // C14: preavviso corto e nessuna indennità; C23: l'indennità c'è, e deve essere quella giusta
      if (vuoto(r.indennita_preavviso)) {
        if (Math.trunc(Number(r.preavviso_giorni)) < minimo) segnala(r, "C14", minimo, Number(r.preavviso_giorni));
      } else {
        const atteso = indennitaPreavviso(tipo, String(r.livello), r.data_assunzione, ces, Number(r.preavviso_giorni),
          mensile, r.scatti, cfg);
        if (Math.abs(Number(r.indennita_preavviso) - atteso) > cfg.tolleranza) segnala(r, "C23", atteso, Number(r.indennita_preavviso));
      }
    }
    if (["fondo_tfr_prec", "tfr_quote_anno", "imponibile_anno", "tfr_liquidato"].every((k) => !vuoto(r[k]))
      && (coefficienteTfr(ces, cfg) != null || salta("C19", "foi")) && si_puo(r, "C19", cfg)) {
      const atteso = tfrLiquidato(Number(r.fondo_tfr_prec), Number(r.tfr_quote_anno), Number(r.imponibile_anno), ces, cfg);
      if (atteso != null && Math.abs(Number(r.tfr_liquidato) - atteso) > cfg.tolleranza) segnala(r, "C19", atteso, Number(r.tfr_liquidato));
    }
  }
  // C20 nel mese, C21 alla cessazione con i dati del conguaglio (come _fisco): una segnalazione, sulla prima voce
  function fisco(r, cfg) {
    const uscita = !vuoto(r.data_cessazione);
    const quale = uscita ? "C21" : "C20";
    if (!fiscoCoperto(cfg)) { salta(quale, "fisco"); return; }
    if (r.illeggibili?.includes("data_cessazione")) { salta("C20", "valore:data_cessazione"); return; }
    // imponibile e giorni dell'anno servono; le somme già trattenute o pagate, se vuote, sono zero (D46)
    const serve = CONGUAGLIO.slice(0, 2).find((c) => vuoto(r[c]) && !assenti.has(c) && !r.illeggibili?.includes(c));
    if (uscita && serve) { salta("C21", `colonna:${serve}`); return; }
    if (!si_puo(r, quale, cfg)) return;
    let codice, atteso;
    if (!uscita) { codice = "C20"; atteso = irpefMese(Number(r.imponibile_irpef), cfg); }
    else {
      codice = "C21";
      atteso = conguaglioCessazione(...CONGUAGLIO.map((c) => num(r[c])), cfg);
    }
    for (const voce of ["irpef", ...FISCO]) {
      // una cella vuota in una colonna che c'è vuol dire zero: chi non ha il bonus spesso ha la cella vuota (D46)
      if (Math.abs(num(r[voce]) - atteso[voce]) > cfg.tolleranza) { segnala(r, codice, atteso[voce], num(r[voce])); return; }
    }
  }
  // C15-C17: le indennità anticipate per l'INPS e la carenza, sulla retribuzione del mese prima (come _assenze)
  const si = (v) => /^(true|vero|1|si|sì|yes|x)$/i.test(String(v ?? "").trim());
  // C22: l'integrazione del datore di lavoro, con le regole del CCNL del cliente
  function assenze(r, p, cfg) {
    const inizio = primoDelMese(cfg.mese);
    const base = p ? centesimi(p.tabellare + p.scatti + p.superminimo) : null;
    const scattiPrec = p ? Number(p.scatti) : 0;
    const mensile = centesimi(r.tabellare + r.scatti + r.superminimo);
    let malattia = null, quota = 0;
    const leggibile = (...k) => !k.some((x) => r.illeggibili?.includes(x));
    if (!vuoto(r.malattia_dal) && !vuoto(r.malattia_al)) {
      const dal = String(r.malattia_dal), al = String(r.malattia_al);
      if (dal >= inizio && !vuoto(r.malattia_inps) && (base != null || salta("C15", "mese_prima")) && si_puo(r, "C15", cfg)) {
        const atteso = indennitaMalattia(base, dal, al, cfg.mese, cfg, scattiPrec);
        if (Math.abs(Number(r.malattia_inps) - atteso) > cfg.tolleranza) segnala(r, "C15", atteso, Number(r.malattia_inps));
      }
      const [carenza] = giorniMalattia(dal, al, cfg.mese, cfg);
      if (carenza && !vuoto(r.malattia_evento_n) && si_puo(r, "C16", cfg)) {
        quota = carenzaPercentuale(Math.trunc(Number(r.malattia_evento_n)), si(r.malattia_esente), cfg,
          (giorno(al) - giorno(dal)) / DAY + 1);
        const pagata = vuoto(r.malattia_carenza) ? 0 : Number(r.malattia_carenza);
        if ((quota === 0 && pagata > cfg.tolleranza) || (quota > 0 && pagata <= cfg.tolleranza))
          segnala(r, "C16", quota ? `${Math.round(quota * 100)}%` : "non dovuta", pagata);
      }
      if (dal >= inizio) malattia = [dal, al];
    }
    let maternita = false;
    if (!vuoto(r.maternita_dal) && !vuoto(r.maternita_al) && !vuoto(r.maternita_inps) && String(r.maternita_dal) >= inizio
      && (base != null || salta("C17", "mese_prima")) && si_puo(r, "C17", cfg)) {
      maternita = true;
      const atteso = indennitaMaternita(base, String(r.maternita_dal), String(r.maternita_al), cfg.mese, cfg, scattiPrec);
      if (Math.abs(Number(r.maternita_inps) - atteso) > cfg.tolleranza) segnala(r, "C17", atteso, Number(r.maternita_inps));
    }
    if ((!malattia && !maternita) || vuoto(r.assenza_trattenuta) || !leggibile("integrazione_datore", "malattia_inps")) return;
    const integrazione = vuoto(r.integrazione_datore) ? 0 : Number(r.integrazione_datore);
    const q = malattia ? quotaNettoGarantita(cfg.mese, cfg, malattia, quota) : quotaNettoGarantita(cfg.mese, cfg);
    if (q != null) {
      if (!fiscoCoperto(cfg)) { salta("C22", "fisco"); return; }
      if (!si_puo(r, "C22", cfg)) return;               // il netto normale si calcola con l'IRPEF dell'anno (D40)
      const garantito = centesimi(nettoNormale(mensile, r.cliente, cfg) * q);
      const effettivo = centesimi(Number(r.netto) + Number(r.altre_trattenute));
      if (effettivo < garantito - cfg.tolleranza) segnala(r, "C22", garantito, effettivo);
    } else if (malattia) {
      const inps = vuoto(r.malattia_inps) ? 0 : Number(r.malattia_inps);
      const attesa = integrazioneLorda(mensile, inps, malattia[0], malattia[1], cfg.mese, cfg);
      if (attesa != null && si_puo(r, "C22", cfg) && integrazione < attesa - cfg.tolleranza) segnala(r, "C22", attesa, integrazione);
    }
  }
  const num = (v) => (vuoto(v) ? 0 : Number(v));
  const tutti = cfg;
  for (const letta of mese) {
    const cfg = regoleDi(letta.cliente, tutti);         // le regole del CCNL del cliente
    const tabella = ccnl[cfg.ccnl] || {};
    const conLivello = (x) => { const l = livelloIn(tabella, x.livello); return l === x.livello ? x : { ...x, livello: l }; };
    const r = conLivello(letta), prima = prevBy.get(chiave(r)), p = prima ? conLivello(prima) : null;
    const t = tabella[r.livello];
    const a = {};
    const ha = (k) => !assenti.has(k) && !r.illeggibili?.includes(k);
    const oltre = (codice, voce, tol) => { if (Math.abs(r[voce] - a[voce]) > tol) segnala(r, codice, a[voce], r[voce]); };
    // un livello che non è nella tabella del CCNL è già una segnalazione; gli altri controlli si fanno lo stesso
    if (!t && ha("livello") && !vuoto(r.livello)) { svolti.C01++; segnala(r, "C01", "livello CCNL valido", r.livello); salta("C02", "livello"); }
    if (!t && ha("livello") && vuoto(r.livello)) for (const k of ["C01", "C02"]) salta(k, "colonna:livello");
    if (t || !ha("livello")) {
      const minimo = minimoInVigore(ccnl[cfg.ccnl], cfg.mese, cfg);
      if ((minimo.coperto || salta("C01", "minimi")) && si_puo(r, "C01", cfg)) {
        a.tabellare = centesimi(t[minimo.colonna] * r.part_time);
        oltre("C01", "tabellare", cfg.tolleranza);
      }
      if (si_puo(r, "C02", cfg)) {
        a.scatti_n = scattiMaturati(r.data_assunzione, cfg.mese, cfg);
        a.scatti = centesimi(t.scatto * a.scatti_n * r.part_time);
        oltre("C02", "scatti", cfg.tolleranza);
      }
    }
    if ((r.lordo <= cfg.prima_fascia || fasciaCoperta(cfg) || !ha("lordo") || salta("C03", "fascia")) && si_puo(r, "C03", cfg)) {
      // l'imponibile previdenziale è il lordo senza le indennità INPS di malattia e maternità
      const previdenziale = centesimi(r.lordo - INDENNITA_INPS.reduce((s, k) => s + num(r[k]), 0));
      a.contributi_inps = contributiCliente(previdenziale, r.cliente, cfg);
      oltre("C03", "contributi_inps", cfg.tolleranza);
    }
    const ordinaria = r.tabellare + r.scatti + r.superminimo;
    if (si_puo(r, "C04", cfg)) {
      a.quota_tfr = centesimi(retribuzioneAnnua(ordinaria, r.scatti, cfg) / cfg.divisore_tfr / 12);
      oltre("C04", "quota_tfr", cfg.tolleranza);
    }
    // senza il cedolino del mese prima il residuo parte da zero solo per chi è entrato in questo mese (D41)
    const nuovo = ha("data_assunzione") && String(r.data_assunzione).slice(0, 7) === cfg.mese;
    const col_prima = (k) => p && !vuoto(p[k]) && !p.illeggibili?.includes(k) && !(cfg.colonne_assenti_prima ?? []).includes(k);
    if ((nuovo || col_prima("ferie_residuo") || salta("C05", "mese_prima")) && si_puo(r, "C05", cfg)) {
      const ferieMese = round4(ferieAnnue(cfg, anniDiServizio(r.data_assunzione, ultimoDelMese(cfg.mese))) / 12);
      a.ferie_residuo = round4((p ? p.ferie_residuo : 0) + ferieMese - r.ferie_godute);
      oltre("C05", "ferie_residuo", cfg.tolleranza_ferie);
    }
    if (VOCI_LORDO.every(([k]) => !r.illeggibili?.includes(k)) && FISCO.every((k) => !r.illeggibili?.includes(k))
      && (!r.voci_ignote || salta("C06", "voci")) && si_puo(r, "C06", cfg)) {
      const extra = VOCI_LORDO.reduce((s, [k, segno]) => s + segno * num(r[k]), 0);
      a.lordo = centesimi(ordinaria + r.straordinari + extra);
      a.netto = centesimi(r.lordo - r.contributi_inps - r.irpef - r.altre_trattenute
        + FISCO.reduce((s, c) => s + (r[c] == null ? 0 : Number(r[c])), 0));
      if (Math.abs(r.lordo - a.lordo) > cfg.tolleranza) segnala(r, "C06", a.lordo, r.lordo);
      else if (Math.abs(r.netto - a.netto) > cfg.tolleranza) segnala(r, "C06", a.netto, r.netto);
    }
    if ((col_prima("netto") || (!nuovo && salta("C07", "mese_prima"))) && si_puo(r, "C07", cfg)) {
      const v = r.netto / p.netto - 1;
      if (Math.abs(v) > cfg.soglia && !r.evento) segnala(r, "C07", p.netto, r.netto);
    }
    if (si_puo(r, "C09", cfg) && !cfValido(r.codice_fiscale)) segnala(r, "C09", "valido", r.codice_fiscale);
    const senzaRatei = ["ratei_13", "ratei_14"].every((k) => ha(k) && r[k] == null);
    if ((!senzaRatei || salta("C11", "colonna:ratei_13"))
      && (!r.illeggibili?.includes("data_cessazione") || salta("C11", "valore:data_cessazione")) && si_puo(r, "C11", cfg)) {
      // per chi lascia nel mese, i dodicesimi si contano fino alla data di uscita
      const [e13, e14] = vuoto(r.data_cessazione) ? ratei(r.data_assunzione, cfg.mese, cfg)
        : [dodicesimiAllaCessazione(r.data_assunzione, r.data_cessazione, inizio13(r.data_cessazione), cfg),
          cfg.mensilita >= 14 ? dodicesimiAllaCessazione(r.data_assunzione, r.data_cessazione, inizio14(r.data_cessazione), cfg) : 0];
      const [r13, r14] = [num(r.ratei_13), num(r.ratei_14)];
      if (r13 !== e13 || r14 !== e14) segnala(r, "C11", `13ª ${e13}; 14ª ${e14}`, `13ª ${r13}; 14ª ${r14}`);
    }
    cessazione(r, cfg);
    fisco(r, cfg);
    assenze(r, p, cfg);
    if ((assenti.has("permessi_residuo") || !vuoto(r.permessi_residuo))
      && (nuovo || col_prima("permessi_residuo") || salta("C18", "mese_prima")) && si_puo(r, "C18", cfg)) {
      const maturati = permessiMese(r.data_assunzione, cfg.mese, posizione(r.cliente, cfg).dipendenti, r.part_time, cfg);
      const atteso = round4((p && !vuoto(p.permessi_residuo) ? Number(p.permessi_residuo) : 0) + maturati
        - (vuoto(r.permessi_goduti) ? 0 : Number(r.permessi_goduti)));
      if (Math.abs(Number(r.permessi_residuo) - atteso) > cfg.tolleranza_ore) segnala(r, "C18", atteso, Number(r.permessi_residuo));
    }
    // C10 confronta le colonne che ci sono in tutti e due i mesi
    const comuni = ANAGRAFICA.filter((c) => ha(c) && col_prima(c));
    if ((comuni.length || (!nuovo && salta("C10", "mese_prima"))) && si_puo(r, "C10", cfg, comuni) && !r.evento) {
      const cambi = comuni.filter((c) => (typeof p[c] === "number" && typeof r[c] === "number"
        ? Math.abs(p[c] - r[c]) > cfg.tolleranza : String(p[c]) !== String(r[c])));
      if (cambi.length) segnala(r, "C10", cambi.map((c) => `${c} ${fmtValore(p[c])}`).join("; "),
        cambi.map((c) => `${c} ${fmtValore(r[c])}`).join("; "));
    }
  }
  const somme = {};
  for (const r of mese) {
    const s = (somme[r.cliente] ||= { irpef: 0, contributi_inps: 0 });
    if (r.illeggibili?.some((k) => SERVE.C08.includes(k))) s.incompleto = true;    // una somma con un buco non si confronta
    s.irpef += r.irpef; s.contributi_inps += r.contributi_inps;
  }
  const f24_possibile = !SERVE.C08.some((k) => assenti.has(k));
  const riconciliazione = [];
  if (f24.length && !f24_possibile) salta("C08", `colonna:${SERVE.C08.find((k) => assenti.has(k))}`);
  if (!f24.length) salta("C08", "f24");
  // un F24 senza cliente si confronta solo se nei cedolini il cliente è uno; e lo stesso al contrario
  const nomi = Object.keys(somme);
  for (const letto of f24_possibile ? f24 : []) {
    const senza = !Object.hasOwn(somme, letto.cliente) && (vuoto(letto.cliente) || (nomi.length === 1 && nomi[0] === "" && f24.length === 1));
    if (senza && nomi.length !== 1) { salta("C08", "f24_cliente"); continue; }
    const f = senza ? { ...letto, cliente: nomi[0] } : letto;
    if (somme[f.cliente]?.incompleto) { salta("C08", "valore:irpef"); continue; }
    svolti.C08++;
    const s = somme[f.cliente] || { irpef: 0, contributi_inps: 0 };
    const irpef = centesimi(s.irpef), inps = centesimi(s.contributi_inps);
    const dr = centesimi(f.ritenute_1001 - irpef), dc = centesimi(f.contributi_dipendente - inps);
    riconciliazione.push({ cliente: f.cliente, ritenute_1001: f.ritenute_1001, irpef, diff_ritenute: dr,
      contributi_dipendente: f.contributi_dipendente, contributi_inps: inps, diff_contributi: dc });
    if (Math.abs(dr) > cfg.tolleranza || Math.abs(dc) > cfg.tolleranza) {
      const voceR = Math.abs(dr) > cfg.tolleranza;
      const atteso = voceR ? irpef : inps, trovato = voceR ? f.ritenute_1001 : f.contributi_dipendente;
      out.push({ matricola: "", cliente: f.cliente, controllo: "C08", voce: CONTROLLI.C08[0], atteso, trovato,
        differenza: trovato - atteso, priorita: "alta" });
    }
  }
  // un controllo mai fatto e mai saltato non ha avuto casi nel mese, oppure il file non ha la colonna che lo dice
  if (mese.length) {
    for (const codice of Object.keys(CONTROLLI)) {
      if (svolti[codice] || saltati[codice]) continue;
      const manca = codice === "C12" ? ["tredicesima", "quattordicesima"].every((k) => assenti.has(k)) && "tredicesima"
        : SERVE[codice].find((k) => assenti.has(k));
      if (manca) saltati[codice] = { [`colonna:${manca}`]: mese.length };
    }
  }
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  out.sort((x, y) => cmp(x.controllo, y.controllo) || cmp(x.cliente, y.cliente) || cmp(x.matricola, y.matricola));
  return { anomalie: out, riconciliazione, svolti, saltati };
}

// La prossima tranche del CCNL di ognuno, dopo il mese controllato: aumento, quanto ne assorbe il superminimo, quanto
// resta da pagare. A settembre 2026, per il Terziario, è quella di novembre (come novembre() in controlli.py). Chi lascia
// prima non la riceve; un CCNL senza altre tranche in tabella non compare.
export function prossimaTranche(mese, ccnl, cfg) {
  return mese.flatMap((r) => {
    const c = regoleDi(r.cliente, cfg), tabella = ccnl[c.ccnl] || {}, t = tabella[r.livello];
    if (!t || !Number.isFinite(r.part_time) || (r.superminimo_assorbibile && !Number.isFinite(r.superminimo))
      || r.illeggibili?.some((k) => ["part_time", "superminimo"].includes(k))) return [];
    const { colonna, prossima } = minimoInVigore(tabella, cfg.mese, c);
    if (!prossima || (!vuoto(r.data_cessazione) && r.data_cessazione < `${prossima.dal}-01`)) return [];
    const aumento = centesimi((t[prossima.colonna] - t[colonna]) * r.part_time);
    const assorbito = r.superminimo_assorbibile ? Math.min(r.superminimo, aumento) : 0;
    return [{ matricola: r.matricola, cliente: r.cliente, dal: prossima.dal, aumento, assorbito,
      da_pagare: centesimi(aumento - assorbito) }];
  });
}

const vuoto = (v) => v == null || (typeof v === "number" && Number.isNaN(v)) || String(v).trim() === "";
// voci del lordo oltre alla retribuzione, con il segno (come VOCI_LORDO in controlli.py)
const VOCI_LORDO = [["tredicesima", 1], ["quattordicesima", 1], ["ferie_liquidate", 1], ["assenza_trattenuta", -1],
  ["malattia_inps", 1], ["malattia_carenza", 1], ["maternita_inps", 1], ["integrazione_datore", 1]];
const INDENNITA_INPS = ["malattia_inps", "maternita_inps"];

// ---- Lettura dei CSV -----------------------------------------------------------------------------
// Accetta virgola o punto e virgola come separatore, e la virgola decimale delle esportazioni italiane.
export function leggiCsv(testo) {
  const righe = testo.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (!righe.length) return [];
  const sep = righe[0].split(";").length > righe[0].split(",").length ? ";" : ",";
  const head = righe[0].split(sep).map((h) => h.trim().toLowerCase());
  return righe.slice(1).map((l) => {
    const v = l.split(sep);
    const o = {};
    head.forEach((h, i) => { o[h] = (v[i] ?? "").trim(); });
    return o;
  });
}

const NUMERI = ["part_time", "tabellare", "scatti_n", "scatti", "superminimo", "straordinari", "lordo", "contributi_inps",
  "imponibile_irpef", "irpef", "altre_trattenute", "netto", "quota_tfr", "ferie_maturate", "ferie_godute", "ferie_residuo",
  "ritenute_1001", "contributi_dipendente"];

const FACOLTATIVI = ["ratei_13", "ratei_14", "preavviso_giorni", "tredicesima", "quattordicesima", "ferie_liquidate",
  "malattia_evento_n", "malattia_inps", "malattia_carenza", "maternita_inps", "permessi_maturati", "permessi_goduti",
  "permessi_residuo", "fondo_tfr_prec", "tfr_quote_anno", "imponibile_anno", "tfr_liquidato",
  "bonus_cuneo", "trattamento_integrativo", "imponibile_fiscale_anno", "giorni_lavoro_anno", "ritenute_anno_prec",
  "cuneo_anno_prec", "ti_anno_prec", "assenza_trattenuta", "integrazione_datore", "indennita_preavviso"];
const DATE_FACOLTATIVE = ["malattia_dal", "malattia_al", "maternita_dal", "maternita_al"];

export function numero(s, decimaleVirgola) {
  if (s === "" || s == null) return 0;
  let t = String(s).replace(/\s|€|'/g, "").replace(/^[−–]/, "-").replace(/^\((.+)\)$/, "-$1")
    .replace(/^(.+)-$/, "-$1");                                               // "12,50-": il segno in coda di molti export
  // Il formato del file decide solo dove un numero è ambiguo ("1.234"): "1234.56" in un file con la virgola non è 123456
  const virgola = t.lastIndexOf(","), punto = t.lastIndexOf(".");
  if (virgola >= 0 && punto >= 0) t = virgola > punto ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (virgola >= 0) t = !decimaleVirgola && /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t) && (decimaleVirgola || t.split(".").length > 2)) t = t.replace(/\./g, "");
  const n = Number(t);
  if (Number.isNaN(n)) throw new Error(`numero non valido: "${s}"`);
  return n;
}

export function data(s) {
  const t = String(s).trim();
  let iso = null;
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) iso = `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/);                      // 01/09/26; da 51 in su è il Novecento
  if (m) iso = `${Number(m[3]) > 50 ? 19 : 20}${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^((?:19|20)\d{2})(\d{2})(\d{2})$/);
  if (m) iso = `${m[1]}-${m[2]}-${m[3]}`;
  // una data che esiste davvero: niente 31 febbraio o mese 13
  const [y, mo, d] = (iso || "").split("-").map(Number);
  const dt = iso && new Date(Date.UTC(y, mo - 1, d));
  if (!dt || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) throw new Error(`data non valida: "${s}"`);
  return iso;
}

// Le righe del file con numeri e date del motore. Un valore che non si legge non ferma il file: la cella finisce in
// `problemi`, il suo nome in `illeggibili` della riga, e i controlli che la usano su quel cedolino non si fanno (D41).
// Senza `problemi` si comporta come prima: il primo valore illeggibile è un'eccezione.
export function normalizza(righe, decimaleVirgola, problemi = null) {
  return righe.map((r, i) => {
    const o = { ...r }, illeggibili = [];
    const leggi = (k, fn) => {
      try { return fn(o[k]); } catch (e) {
        if (!problemi) throw e;
        problemi.push({ riga: i, matricola: String(r.matricola ?? "").trim(), campo: k, valore: String(r[k]) });
        illeggibili.push(k);
        return null;
      }
    };
    // la quota di part-time si scrive spesso in percentuale: "100", "50%"
    if ("part_time" in o) {
      o.part_time = leggi("part_time", (v) => {
        const s = String(v ?? "").trim();
        const n = s.endsWith("%") ? numero(s.slice(0, -1), decimaleVirgola) / 100 : numero(s, decimaleVirgola);
        // chi è a tempo pieno ha spesso la cella vuota, o zero: una quota di zero non esiste (D46)
        return n === 0 ? 1 : n > 1.5 ? n / 100 : n;
      });
    }
    for (const k of NUMERI) if (k in o && k !== "part_time") o[k] = leggi(k, (v) => numero(v, decimaleVirgola));
    for (const k of ["matricola", "cliente"]) if (k in o) o[k] = String(o[k] ?? "").trim();   // 1001 e "1001" sono lo stesso
    for (const k of FACOLTATIVI) {                        // facoltative: vuote vuol dire "non indicate", non zero
      o[k] = k in o && String(o[k]).trim() !== "" ? leggi(k, (v) => numero(v, decimaleVirgola)) : null;
    }
    if ("data_assunzione" in o) o.data_assunzione = leggi("data_assunzione", data);
    for (const k of ["data_cessazione", ...DATE_FACOLTATIVE]) o[k] = vuoto(o[k]) ? null : leggi(k, data);
    o.tipo_cessazione = String(o.tipo_cessazione ?? "").trim().toLowerCase();
    if ("superminimo_assorbibile" in o) o.superminimo_assorbibile = /^(true|1|s[iì]|vero|x)$/i.test(String(o.superminimo_assorbibile));
    if ("livello" in o) o.livello = String(o.livello).replace(/[°º]/g, "").trim();
    if ("evento" in o) o.evento = String(o.evento || "").trim();
    if (illeggibili.length) o.illeggibili = illeggibili;
    return o;
  });
}
