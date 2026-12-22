// Il lavoro fatto sulle segnalazioni: cosa va corretto, cosa va bene così e perché. Resta nella memoria di questo browser,
// si può salvare in un file e riaprire altrove, e si cancella con un pulsante (D45). Nei dati salvati ci sono clienti,
// matricole, codici dei controlli e note: mai importi, nomi, codici fiscali o cedolini interi.

const CHIAVE = "controlli-cedolini.lavoro";
const VERSIONE = 1, MESI = 14;                                   // si tengono gli ultimi 14 mesi
export const STATI = ["vedere", "correggere", "accettata"];
const nuovo = () => ({ versione: VERSIONE, clienti: {}, segnalazioni: {}, giri: {} });
const oggetto = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
const breve = (x, n = 2000) => String(x ?? "").slice(0, n);
const numero = (x) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : 0);

// Un file di lavoro può arrivare da chiunque: si prende solo quello che ha la forma giusta.
export function pulisci(x, contratti) {
  if (oggetto(x).versione !== VERSIONE) throw new Error("versione");
  const out = nuovo();
  for (const [nome, c] of Object.entries(oggetto(x.clienti))) {
    if (contratti.includes(c?.ccnl)) metti(out.clienti, nome, { ccnl: c.ccnl, media_semestre: numero(c.media_semestre), dipendenti: numero(c.dipendenti), fis: c.fis !== false });
  }
  for (const [k, s] of Object.entries(oggetto(x.segnalazioni))) {
    if (STATI.includes(s?.stato) && chiaveBuona(k)) metti(out.segnalazioni, k, { stato: s.stato, nota: breve(s.nota), impronta: breve(s.impronta, 300), il: breve(s.il, 10) });
  }
  for (const [mese, g] of Object.entries(oggetto(x.giri))) {
    if (!/^\d{4}-\d{2}$/.test(mese)) continue;
    const per = {};
    for (const [cliente, l] of Object.entries(oggetto(g))) if (Array.isArray(l)) metti(per, cliente, l.filter(chiaveBuona));
    out.giri[mese] = per;
  }
  return out;
}
// "__proto__" come nome di un cliente resta un nome
const metti = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true });
const chiaveBuona = (k) => { try { const v = JSON.parse(k); return Array.isArray(v) && v.length === 4 && v.every((x) => typeof x === "string"); } catch { return false; } };
const prendi = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);

export const chiave = (mese, a) => JSON.stringify([mese, a.cliente, a.matricola, a.controllo]);
const valore = (v) => (typeof v === "number" ? v.toFixed(2) : String(v ?? ""));
// Basta sapere se atteso e trovato sono cambiati: si salva un'impronta e non i valori, che per C09 sono un codice fiscale.
export function impronta(a) {
  let h = 2166136261;
  for (const c of `${valore(a.atteso)}|${valore(a.trovato)}`) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h.toString(36);
}

export function apriLavoro({ storage, contratti, durevole = true }) {
  let dati = nuovo(), salvato = durevole;
  if (durevole) {
    try { const t = storage.getItem(CHIAVE); if (t) dati = pulisci(JSON.parse(t), contratti); } catch { /* memoria bloccata o dati vecchi: si riparte */ }
  }
  function scrivi() {
    if (!durevole) return;
    const vecchi = Object.keys(dati.giri).sort().slice(0, -MESI);
    for (const m of vecchi) delete dati.giri[m];
    if (vecchi.length) {
      for (const k of Object.keys(dati.segnalazioni)) if (vecchi.includes(JSON.parse(k)[0])) delete dati.segnalazioni[k];
    }
    try { storage.setItem(CHIAVE, JSON.stringify(dati)); salvato = true; } catch { salvato = false; }
  }
  return {
    get salvato() { return salvato; },
    get clienti() { return dati.clienti; },
    vuoto: () => !Object.keys(dati.clienti).length && !Object.keys(dati.segnalazioni).length && !Object.keys(dati.giri).length,
    ricordaClienti(lista) {
      for (const { nome, ccnl, media_semestre, dipendenti, fis } of lista) metti(dati.clienti, nome, { ccnl, media_semestre, dipendenti, fis });
      scrivi();
    },
    // Lo stato di una segnalazione. Se gli importi sono cambiati da quando era stata chiusa, si riapre con la nota di prima.
    stato(mese, a) {
      const s = prendi(dati.segnalazioni, chiave(mese, a));
      if (!s) return { stato: "vedere", nota: "", riaperta: false };
      const riaperta = s.impronta !== impronta(a) && s.stato !== "vedere";
      return { stato: riaperta ? "vedere" : s.stato, nota: s.nota, riaperta };
    },
    segna(mese, a, cambio) {
      const k = chiave(mese, a), s = this.stato(mese, a);
      const nuovoStato = { stato: cambio.stato ?? s.stato, nota: breve(cambio.nota ?? s.nota) };
      if (nuovoStato.stato === "vedere" && !nuovoStato.nota) delete dati.segnalazioni[k];
      else metti(dati.segnalazioni, k, { ...nuovoStato, impronta: impronta(a), il: new Date().toISOString().slice(0, 10) });
    },
    salva: scrivi,
    // Confronta con l'ultimo giro dello stesso mese, solo per i clienti presenti: quali segnalazioni non ci sono più.
    registraGiro(mese, clienti, anomalie) {
      const prima = dati.giri[mese] ??= {};
      const ora = new Set(anomalie.map((a) => chiave(mese, a)));
      let risolte = 0, rifatto = false;
      for (const c of clienti) {
        const p = prendi(prima, c);
        if (p) { rifatto = true; risolte += p.filter((k) => !ora.has(k)).length; }
        metti(prima, c, anomalie.filter((a) => a.cliente === c).map((a) => chiave(mese, a)));
      }
      scrivi();
      return { rifatto, risolte };
    },
    esporta: () => JSON.stringify(dati, null, 1),
    // Unisce un file di lavoro a quello che c'è: dove i due dicono cose diverse vale il file.
    importa(testo) {
      const x = pulisci(JSON.parse(testo), contratti);
      for (const parte of ["clienti", "segnalazioni"]) for (const [k, v] of Object.entries(x[parte])) metti(dati[parte], k, v);
      for (const [m, g] of Object.entries(x.giri)) { dati.giri[m] ??= {}; for (const [c, l] of Object.entries(g)) metti(dati.giri[m], c, l); }
      scrivi();
      return { clienti: Object.keys(x.clienti).length, segnalazioni: Object.keys(x.segnalazioni).length };
    },
    cancella() {
      dati = nuovo();
      if (durevole) try { storage.removeItem(CHIAVE); } catch { /* memoria bloccata */ }
    },
  };
}
