// Gli export "a righe": una riga per voce di paga invece di una riga per cedolino. Qui ogni voce si abbina a una colonna
// dei controlli, e le righe di un dipendente diventano il suo cedolino (D43).
import { normalise } from "./design/table.js";
import { CAMPI_CEDOLINI, normalizzaMese } from "./campi.js";
import { numero } from "./controlli.js";

// Le colonne che descrivono una voce. `importo`, oppure la coppia `competenze` e `trattenute` di molti tabulati.
export const CAMPI_RIGHE = [
  ["voce", ["codice voce", "cod voce", "cod_voce", "codice", "causale", "pay item", "item code"]],
  ["descrizione", ["descrizione voce", "descr voce", "desc voce", "nome voce", "item", "item description", "description"]],
  ["importo", ["importo voce", "valore", "totale voce", "amount"]],
  ["competenze", ["importo competenze", "a credito", "avere", "earnings"]],
  ["trattenute_voce", ["trattenute", "importo trattenute", "ritenute", "a debito", "dare", "deductions"]],
  ["quantita", ["qta", "quantità", "ore giorni", "ore", "giorni", "numero", "quantity", "units"]],
].map(([key, aliases]) => ({ key, required: false, aliases }));

// Quello che si legge dalla quantità della voce e non dal suo importo.
const DA_QUANTITA = new Set(["scatti_n", "ferie_maturate", "ferie_godute", "ferie_residuo", "ratei_13", "ratei_14", "preavviso_giorni",
  "permessi_maturati", "permessi_goduti", "permessi_residuo", "giorni_lavoro_anno", "malattia_evento_n"]);
// Trattenute: alcuni export le scrivono negative; i controlli le vogliono positive.
const TRATTENUTE = new Set(["contributi_inps", "irpef", "altre_trattenute", "assenza_trattenuta"]);
// Dati della persona, non voci: stanno nelle colonne, ripetuti su ogni riga.
const ANAGRAFICI = new Set(["mese", "matricola", "cliente", "ccnl", "qualifica", "codice_fiscale", "livello", "data_assunzione", "part_time",
  "evento", "superminimo_assorbibile", "data_cessazione", "tipo_cessazione", "malattia_dal", "malattia_al", "malattia_esente",
  "maternita_dal", "maternita_al"]);
export const CAMPI_PERSONA = CAMPI_CEDOLINI.filter((f) => ANAGRAFICI.has(f.key));
export const CAMPI_VOCE = CAMPI_CEDOLINI.filter((f) => !ANAGRAFICI.has(f.key));

// Nomi di voce frequenti che non sono nomi di colonna.
const NOMI = {
  tabellare: ["paga base", "minimo contrattuale", "retribuzione base", "stipendio", "minimo tabellare conglobato"],
  scatti: ["scatti di anzianita", "aumenti periodici di anzianita", "aumenti periodici"],
  superminimo: ["superminimo assorbibile", "superminimo non assorbibile", "assegno ad personam", "ad personam"],
  straordinari: ["lavoro straordinario feriale", "straordinario 15", "straordinario 25", "straordinario 30", "maggiorazione straordinario"],
  contributi_inps: ["contributi previdenziali", "contributo ivs", "contributi inps", "ritenute previdenziali", "contributi fap"],
  irpef: ["irpef", "ritenute fiscali", "trattenuta irpef", "irpef mese"],
  altre_trattenute: ["addizionale regionale", "addizionale comunale", "trattenuta sindacale", "acconto addizionale comunale"],
  netto: ["netto del mese", "netto busta", "netto"],
  tredicesima: ["tredicesima mensilita", "13ma mensilita", "gratifica natalizia"],
  quattordicesima: ["quattordicesima mensilita", "14ma mensilita"],
  ferie_liquidate: ["indennita sostitutiva ferie", "ferie non godute"],
  bonus_cuneo: ["somma aggiuntiva l 207 2024", "bonus l 207 2024", "somma integrativa cuneo"],
};

// L'export è a righe quando ha una colonna di voci e lo stesso dipendente compare più volte nello stesso mese.
export function aRighe(rows, righe, persona) {
  if (!(righe.voce || righe.descrizione) || !(righe.importo || righe.competenze || righe.trattenute_voce) || !persona.matricola) return false;
  const visti = new Set();
  for (const r of rows) {
    const k = [persona.mese, persona.cliente, persona.matricola].map((h) => (h ? r[h] : "")).join("\u0001");
    if (visti.has(k)) return true;
    visti.add(k);
  }
  return false;
}

const codiceDi = (r, righe) => String(r[righe.voce || righe.descrizione] ?? "").trim();
const nomeDi = (r, righe) => String(r[righe.descrizione || righe.voce] ?? "").trim();
const leggi = (v, virgola) => { try { return numero(v, virgola); } catch { return NaN; } };
function importo(r, righe, virgola) {
  if (righe.importo && String(r[righe.importo] ?? "").trim() !== "") return leggi(r[righe.importo], virgola);
  const c = righe.competenze ? leggi(r[righe.competenze], virgola) : 0, t = righe.trattenute_voce ? leggi(r[righe.trattenute_voce], virgola) : 0;
  return c !== 0 ? c : t;
}

export function suggerisci(nome) {
  const n = normalise(nome);
  for (const f of CAMPI_VOCE) {
    if ([f.key, ...f.aliases, ...(NOMI[f.key] ?? [])].some((a) => normalise(a) === n)) return f.key;
  }
  return "";
}

// Le voci del file, dalla più frequente, con la colonna proposta. "" vuol dire da abbinare, "-" vuol dire che non serve.
export function elencoVoci(rows, righe, virgola, scelte = {}) {
  const per = new Map();
  for (const r of rows) {
    const codice = codiceDi(r, righe);
    if (!codice) continue;
    const v = per.get(codice) ?? { codice, nome: nomeDi(r, righe), righe: 0, totale: 0 };
    v.righe++;
    v.totale += importo(r, righe, virgola) || 0;
    per.set(codice, v);
  }
  return [...per.values()].sort((a, b) => b.righe - a.righe || (a.codice < b.codice ? -1 : 1))
    .map((v) => ({ ...v, campo: Object.hasOwn(scelte, v.codice) ? scelte[v.codice] : suggerisci(v.nome) || suggerisci(v.codice) }));
}

// Da una riga per voce a una riga per cedolino. Le voci abbinate allo stesso campo si sommano. Un cedolino che ha una voce
// ancora da abbinare lo porta scritto (`voci_ignote`): la quadratura non si può fare senza sapere cos'è.
export function inCedolini(rows, righe, persona, voci, virgola) {
  const campo = new Map(voci.map((v) => [v.codice, v.campo]));
  const usati = new Set(voci.map((v) => v.campo).filter((c) => c && c !== "-"));
  const per = new Map();
  for (const r of rows) {
    const matricola = String(r[persona.matricola] ?? "").trim();
    if (!matricola) continue;
    const mese = persona.mese ? normalizzaMese(r[persona.mese]) || String(r[persona.mese] ?? "") : "";
    const k = [mese, persona.cliente ? r[persona.cliente] : "", matricola].join("\u0001");
    let c = per.get(k);
    if (!c) per.set(k, c = Object.fromEntries([...usati].map((u) => [u, ""])));
    for (const [chiave, h] of Object.entries(persona)) {
      if (h && String(c[chiave] ?? "").trim() === "") c[chiave] = r[h];        // il primo valore scritto vale per tutto il cedolino
    }
    const codice = codiceDi(r, righe), f = campo.get(codice);
    if (!codice || f === "-") continue;
    if (!f) { c.voci_ignote = true; continue; }
    const q = righe.quantita ? String(r[righe.quantita] ?? "").trim() : "";
    const x = DA_QUANTITA.has(f) && q !== "" ? leggi(q, virgola) : importo(r, righe, virgola);
    if (c[f] === "n.d.") continue;
    c[f] = Number.isNaN(x) ? "n.d." : (c[f] === "" ? 0 : c[f]) + x;              // illeggibile: il motore lo dichiara
  }
  for (const c of per.values()) {
    for (const [k, v] of Object.entries(c)) {
      if (typeof v !== "number") continue;
      const x = Math.round(v * 10000) / 10000;
      c[k] = TRATTENUTE.has(k) && x < 0 ? -x : x;
    }
  }
  return [...per.values()];
}
