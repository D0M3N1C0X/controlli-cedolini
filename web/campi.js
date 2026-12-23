// Le colonne che i controlli leggono, con i nomi che gli export dei software paghe usano spesso, e i formati del mese.
// Solo la matricola è indispensabile: ogni altra colonna, se manca, fa saltare i controlli che la usano, e la pagina
// scrive quali (D41).

export const CAMPI_CEDOLINI = [
  ["mese", false, ["periodo", "mese di riferimento", "competenza", "month"]],
  ["matricola", true, ["codice dipendente", "cod dipendente", "id dipendente", "matr", "dipendente", "employee id"]],
  ["cliente", false, ["azienda", "ditta", "codice azienda", "codice ditta", "cod azienda", "cod ditta", "ragione sociale", "client", "company"]],
  ["ccnl", false, ["contratto", "contratto collettivo", "ccnl applicato", "agreement"]],
  ["qualifica", false, ["qualifica contrattuale", "tipo qualifica", "operaio impiegato", "job category"]],
  ["codice_fiscale", false, ["cf", "cod fiscale", "codice fiscale dipendente", "tax code"]],
  ["livello", false, ["inquadramento", "livello inquadramento", "liv", "grade"]],
  ["data_assunzione", false, ["data di assunzione", "assunzione", "data assunz", "hiring date"]],
  ["part_time", false, ["percentuale part time", "perc part time", "pt", "part time"]],
  ["evento", false, ["eventi", "evento del mese", "event"]],
  ["superminimo_assorbibile", false, ["superminimo assorbibile", "assorbibile"]],
  ["tabellare", false, ["minimo tabellare", "retribuzione tabellare", "paga tabellare"]],
  ["scatti_n", false, ["numero scatti", "n scatti"]],
  ["scatti", false, ["scatti anzianita", "importo scatti"]],
  ["superminimo", false, ["superminimo individuale"]],
  ["straordinari", false, ["straordinario", "lavoro straordinario"]],
  ["lordo", false, ["totale competenze", "retribuzione lorda", "totale lordo", "gross"]],
  ["contributi_inps", false, ["contributi", "inps dipendente", "contributi c dipendente", "contributi a carico dipendente"]],
  ["imponibile_irpef", false, ["imponibile fiscale"]],
  ["irpef", false, ["ritenute irpef", "irpef netta"]],
  ["altre_trattenute", false, ["trattenute", "altre ritenute"]],
  ["netto", false, ["netto in busta", "netto a pagare", "net"]],
  ["quota_tfr", false, ["tfr", "rateo tfr", "quota tfr mese"]],
  ["ferie_maturate", false, ["ferie maturate nel mese"]],
  ["ferie_godute", false, ["ferie fruite", "ferie godute nel mese"]],
  ["ferie_residuo", false, ["residuo ferie", "ferie residue"]],
  ["ratei_13", false, ["ratei tredicesima", "ratei 13a", "dodicesimi tredicesima"]],
  ["ratei_14", false, ["ratei quattordicesima", "ratei 14a", "dodicesimi quattordicesima"]],
  ["data_cessazione", false, ["data di cessazione", "cessazione", "data licenziamento", "data dimissioni", "leaving date"]],
  ["tipo_cessazione", false, ["tipo di cessazione", "motivo cessazione", "causale cessazione"]],
  ["preavviso_giorni", false, ["preavviso", "giorni di preavviso", "giorni preavviso", "notice days"]],
  ["tredicesima", false, ["tredicesima mensilita", "13a mensilita", "mensilita 13"]],
  ["quattordicesima", false, ["quattordicesima mensilita", "14a mensilita", "mensilita 14"]],
  ["ferie_liquidate", false, ["indennita ferie non godute", "ferie liquidate", "ferie non godute liquidate"]],
  ["malattia_dal", false, ["inizio malattia", "malattia dal", "data inizio malattia"]],
  ["malattia_al", false, ["fine malattia", "malattia al", "data fine malattia"]],
  ["malattia_evento_n", false, ["evento malattia", "numero evento malattia", "evento n"]],
  ["malattia_esente", false, ["esente carenza", "malattia esente"]],
  ["malattia_inps", false, ["indennita malattia inps", "malattia inps", "indennita malattia"]],
  ["malattia_carenza", false, ["carenza", "carenza malattia", "integrazione carenza"]],
  ["maternita_dal", false, ["inizio maternita", "maternita dal", "congedo maternita dal"]],
  ["maternita_al", false, ["fine maternita", "maternita al", "congedo maternita al"]],
  ["maternita_inps", false, ["indennita maternita inps", "maternita inps", "indennita maternita"]],
  ["permessi_maturati", false, ["permessi maturati", "rol maturati", "ore permesso maturate"]],
  ["permessi_goduti", false, ["permessi goduti", "rol goduti", "permessi fruiti"]],
  ["permessi_residuo", false, ["residuo permessi", "residuo rol", "permessi residui"]],
  ["fondo_tfr_prec", false, ["fondo tfr", "fondo tfr al 31 12", "tfr anni precedenti"]],
  ["tfr_quote_anno", false, ["quote tfr anno", "tfr anno corrente", "tfr maturato anno"]],
  ["imponibile_anno", false, ["imponibile previdenziale anno", "imponibile anno"]],
  ["tfr_liquidato", false, ["tfr liquidato", "tfr lordo liquidato", "liquidazione tfr"]],
  ["bonus_cuneo", false, ["somma cuneo", "cuneo fiscale", "bonus cuneo", "somma non imponibile cuneo"]],
  ["trattamento_integrativo", false, ["trattamento integrativo", "ex bonus renzi", "tratt integrativo"]],
  ["imponibile_fiscale_anno", false, ["imponibile fiscale anno", "imponibile irpef anno", "imponibile fiscale progressivo"]],
  ["giorni_lavoro_anno", false, ["giorni lavoro anno", "giorni detrazione", "giorni lavoro"]],
  ["ritenute_anno_prec", false, ["ritenute anno", "irpef trattenuta anno", "ritenute mesi precedenti"]],
  ["cuneo_anno_prec", false, ["cuneo anno", "cuneo erogato anno", "cuneo mesi precedenti"]],
  ["ti_anno_prec", false, ["trattamento integrativo anno", "ti erogato anno", "trattamento integrativo mesi precedenti"]],
  ["assenza_trattenuta", false, ["trattenuta assenza", "assenza", "giorni non lavorati", "trattenuta malattia"]],
  ["integrazione_datore", false, ["integrazione", "integrazione malattia", "integrazione azienda", "integrazione datore"]],
  ["indennita_preavviso", false, ["indennità preavviso", "indennita preavviso", "indennità sostitutiva del preavviso", "mancato preavviso", "preavviso non lavorato"]],
].map(([key, required, aliases]) => ({ key, required, aliases }));
export const CAMPI_F24 = [
  ["cliente", false, ["azienda", "ditta", "client"]],
  ["mese", false, ["periodo", "mese di riferimento"]],
  ["ritenute_1001", true, ["codice tributo 1001", "ritenute 1001", "irpef 1001"]],
  ["contributi_dipendente", true, ["contributi dipendenti", "inps dipendente", "contributi a carico dipendenti"]],
].map(([key, required, aliases]) => ({ key, required, aliases }));

// Queste colonne in un export buono hanno sempre qualche valore: se il file le ha ma sono tutte vuote, è come se mancassero,
// e i controlli che le usano si dichiarano non fatti invece di leggere zero su ogni cedolino (D46).
const MAI_VUOTE = ["codice_fiscale", "livello", "data_assunzione", "part_time", "tabellare", "lordo", "contributi_inps", "imponibile_irpef",
  "irpef", "netto", "quota_tfr", "ferie_residuo", "ratei_13", "permessi_residuo", "bonus_cuneo", "trattamento_integrativo"];
export const colonneVuote = (righe) => (righe.length ? MAI_VUOTE.filter((k) => k in righe[0] && righe.every((r) => String(r[k] ?? "").trim() === "")) : []);

// Il mese come lo scrivono gli export: 2026-09, 2026-09-01, 09/2026, 01/09/2026, 202609, "settembre 2026".
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function normalizzaMese(v) {
  const s = String(v ?? "").trim().toLowerCase();
  const ok = (y, m) => (m >= 1 && m <= 12 ? `${y}-${String(m).padStart(2, "0")}` : "");
  let m = s.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?/);
  if (m) return ok(m[1], Number(m[2]));
  m = s.match(/^\d{1,2}[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return ok(m[2], Number(m[1]));
  m = s.match(/^(\d{1,2})[/.-](\d{4})$/);
  if (m) return ok(m[2], Number(m[1]));
  m = s.match(/^(\d{4})(\d{2})$/);
  if (m) return ok(m[1], Number(m[2]));
  m = s.match(/^([a-zà-ù]+)\.?\s+(\d{4})$/);
  if (m) {
    const k = m[1].slice(0, 3), i = Math.max(MESI.indexOf(k), MONTHS.indexOf(k));
    return i >= 0 ? ok(m[2], i + 1) : "";
  }
  return "";
}

export function mesePrima(m) {
  const [y, mo] = m.split("-").map(Number);
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
}
