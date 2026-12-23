// Ogni cliente ha il suo contratto e la sua posizione INPS. Qui si propongono dal file e si ricordano sul computer (D44).
import { livelloIn, minimoInVigore } from "./controlli.js";

export const CONTRATTI = ["terziario", "metalmeccanico", "turismo", "logistica"];

// Il CCNL scritto nel file, se c'è una colonna: "CCNL Terziario Confcommercio", "Metalmeccanica Industria", o il codice CNEL.
export function leggiCcnl(v) {
  const s = String(v ?? "").toLowerCase();
  if (/artigian|cooperat|confapi|confesercenti|alberg|federalberghi/.test(s)) return null;      // contratti vicini, ma con altre tabelle
  if (/metalm|c011/.test(s)) return "metalmeccanico";
  if (/turismo|pubblici esercizi|fipe|h05y/.test(s)) return "turismo";
  if (/logistica|i100/.test(s)) return "logistica";
  if (/terziario|commercio|h011/.test(s)) return "terziario";
  return null;
}

// Il contratto si riconosce dai minimi: quello in cui il tabellare di più cedolini è, al centesimo, il minimo del livello.
export function riconosciCcnl(righe, ccnl, cfg) {
  const scritti = righe.map((r) => leggiCcnl(r.ccnl)).filter(Boolean);
  if (scritti.length) return { ccnl: piuFrequente(scritti), da: "file" };
  let migliore = { ccnl: null, quota: 0 };
  const buone = righe.filter((r) => r.livello && r.tabellare > 0);
  for (const k of CONTRATTI) {
    const tranche = minimoInVigore(ccnl[k], cfg.mese, { ...cfg, ...cfg.regole[k] });
    const n = buone.filter((r) => {
      const t = ccnl[k][livelloIn(ccnl[k], r.livello)];
      return t && Math.abs(t[tranche.colonna] * (r.part_time || 1) - r.tabellare) <= 0.05;
    }).length;
    const quota = buone.length ? n / buone.length : 0;
    if (quota > migliore.quota) migliore = { ccnl: k, quota };
  }
  return migliore.quota >= 0.3 ? { ccnl: migliore.ccnl, da: "minimi" } : { ccnl: null, da: "" };
}
function piuFrequente(l) {
  const n = {};
  l.forEach((x) => { n[x] = (n[x] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0];
}

// Una riga per cliente: quella salvata, o una proposta dal file. Il numero di dipendenti proposto è quello dei cedolini:
// la media del semestre la conosce solo l'azienda, quindi finché non è confermata la pagina la chiama "stimata".
export function proponi(righe, ccnl, cfg, salvati = {}) {
  const nomi = [...new Set(righe.map((r) => r.cliente))].sort((a, b) => a.localeCompare(b, "it", { numeric: true }));
  return nomi.map((nome) => {
    const sue = righe.filter((r) => r.cliente === nome);
    const s = Object.hasOwn(salvati, nome) ? salvati[nome] : null;
    if (s) return { nome, cedolini: sue.length, ...s, da: "salvato", stimato: false };
    const { ccnl: k, da } = riconosciCcnl(sue, ccnl, cfg);
    return { nome, cedolini: sue.length, ccnl: k ?? cfg.ccnl_default, da: da || "nessuno", media_semestre: sue.length, dipendenti: sue.length,
      fis: (k ?? cfg.ccnl_default) !== "metalmeccanico", stimato: true };
  });
}
export const posizioni = (clienti) => Object.fromEntries(clienti.map(({ nome, ccnl, media_semestre, dipendenti, fis }) =>
  [nome, { ccnl, media_semestre, dipendenti, fis }]));
