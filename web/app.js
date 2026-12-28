// The page: files in, columns and pay items matched, clients set, checks run, flags worked through.
// The checks are in controlli.js, verified against Python on every change; voci.js, clienti.js and lavoro.js hold what can be
// tested without a browser. Nothing here talks to a server: inputs.json and testi.json come from this same page.
import { esegui, prossimaTranche, normalizza, SERVE, CONTROLLI } from "./controlli.js";
import { createI18n } from "./design/i18n.js";
import { readTable, parseCsv, matchColumns, applyMapping, savedMapping, rememberMapping, download } from "./design/table.js";
import { writeXlsx } from "./design/xlsx.js";
import { UI } from "./lingua.js";
import { CAMPI_CEDOLINI, CAMPI_F24, colonneVuote, normalizzaMese, mesePrima } from "./campi.js";
import { CAMPI_RIGHE, CAMPI_PERSONA, CAMPI_VOCE, aRighe, elencoVoci, inCedolini } from "./voci.js";
import { CONTRATTI, proponi, posizioni } from "./clienti.js";
import { apriLavoro, STATI } from "./lavoro.js";

const [{ cfg: CFG, ccnl: CCNL }, TESTI] = await Promise.all(["./inputs.json", "./testi.json"].map((u) => fetch(u).then((r) => r.json())));
const NOMI_CCNL = { terziario: "Terziario (Confcommercio)", metalmeccanico: "Metalmeccanico industria (Federmeccanica)",
  turismo: "Turismo, pubblici esercizi (Fipe)", logistica: "Logistica e trasporto merci (Confetra)" };
const CODICI = Object.keys(CONTROLLI), PAGINA = 100;

const i18n = createI18n(UI, "it");
const t = i18n.t;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const testo = (codice) => TESTI[i18n.lang][codice];
const nomeCliente = (c) => (c === "" ? t("azienda") : /^[\w-]{1,6}$/.test(c) ? t("clienteN", { c }) : c);
const opzione = (v, nome, scelto) => `<option value="${esc(v)}"${v === scelto ? " selected" : ""}>${esc(nome)}</option>`;
const memoria = (() => { try { return localStorage; } catch { return null; } })();

// ---- state ------------------------------------------------------------------------------------------
const files = { mese: null, prima: null, f24: null };       // { name, headers, rows, decimalComma, sheet }
const mapping = { mese: {}, prima: {}, f24: {} };           // our column -> the file's column
const righeMap = { mese: {}, prima: {} };                   // for files with one row per pay item
let voci = [];                                              // the pay items of both files, with the column each one feeds
let clienti = [], letti = null, risultato = null;
let esempio = false, meseAMano = false, mostrate = PAGINA;
const mio = apriLavoro({ storage: memoria, contratti: CONTRATTI, durevole: !!memoria });
let lavoro = mio;                                           // the example works on a copy that is never saved

$("soglia").value = CFG.soglia;
$("mese").value = CFG.mese;

function messaggio(text, kind = "error") {
  $("errore").textContent = text || "";
  $("errore").className = `s-msg is-${kind}${text ? " is-shown" : ""}`;
}
const detto = (text, dove = "detto") => { $(dove).textContent = text; };

// ---- files ------------------------------------------------------------------------------------------
function scriviNomi() {
  for (const slot of Object.keys(files)) {
    const f = files[slot], p = $(`nome-${slot}`);
    p.textContent = f ? `${f.name}, ${f.sheet ? t("fileFoglio", { n: i18n.number(f.rows.length), s: f.sheet }) : t("fileRighe", { n: i18n.number(f.rows.length) })}` : t(p.dataset.vuoto);
    $(`drop-${slot}`).classList.toggle("is-done", !!f);
    const togli = document.querySelector(`[data-togli="${slot}"]`);
    if (togli) togli.hidden = !f;
  }
  $("passo-file").classList.toggle("fatta", !!files.mese);
}
function esciDaEsempio() {
  if (!esempio) return;
  esempio = false; lavoro = mio;
  files.mese = files.prima = files.f24 = null;
}
async function prendiFile(slot, file) {
  try {
    const table = await readTable(file, { fields: slot === "f24" ? CAMPI_F24 : [...CAMPI_CEDOLINI, ...CAMPI_RIGHE], loose: true });
    if (!table.rows.length) throw new Error(t("fileRighe", { n: 0 }));
    esciDaEsempio();
    files[slot] = { name: file.name, ...table };
    if (slot === "mese") meseAMano = false;
    messaggio("");
    nuoviFile();
    if (slot === "mese") $("passo-colonne").scrollIntoView({ behavior: dolce(), block: "start" });
  } catch (e) {
    messaggio(t("eFile", { f: file.name, e: e.message }));
  }
}
const dolce = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
function nuoviFile() {
  risultato = null;                                         // results of other files no longer apply
  $("risultati").hidden = true;
  scriviNomi(); abbinaColonne(); leggiTutto(); disegnaGriglia();
}
function trascina(el, slot) {
  el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("is-over"); });
  el.addEventListener("dragleave", () => el.classList.remove("is-over"));
  el.addEventListener("drop", (e) => { e.preventDefault(); el.classList.remove("is-over"); if (e.dataTransfer.files[0]) prendiFile(slot, e.dataTransfer.files[0]); });
}
for (const slot of Object.keys(files)) {
  const input = $(`file-${slot}`);
  input.addEventListener("change", () => { if (input.files[0]) prendiFile(slot, input.files[0]); input.value = ""; });
  trascina($(`drop-${slot}`), slot);
}
trascina($("fascia"), "mese");
$("scegli").addEventListener("click", () => $("file-mese").click());
document.querySelectorAll("[data-togli]").forEach((b) => b.addEventListener("click", () => { files[b.dataset.togli] = null; nuoviFile(); }));

$("esempio").addEventListener("click", async () => {
  try {
    const [c, f] = await Promise.all(["cedolini.csv", "f24.csv"].map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`${u}: ${r.status}`);
      return r.text();
    }));
    esempio = true; meseAMano = false;
    lavoro = apriLavoro({ storage: null, contratti: CONTRATTI, durevole: false });
    lavoro.ricordaClienti(Object.entries(CFG.posizioni).map(([nome, p]) => ({ nome, ...p })));
    files.mese = { name: "cedolini.csv", ...parseCsv(c) }; files.f24 = { name: "f24.csv", ...parseCsv(f) }; files.prima = null;
    messaggio("");
    nuoviFile();
    controlla();
  } catch (e) { messaggio(t("eFile", { f: "cedolini.csv", e: e.message })); }
});

// ---- columns and pay items --------------------------------------------------------------------------
const campi = (slot) => (slot === "f24" ? CAMPI_F24 : files[slot]?.aRighe ? CAMPI_PERSONA : CAMPI_CEDOLINI);
const chiaveSalvata = (slot) => (slot === "f24" ? "f24" : files[slot]?.aRighe ? "righe" : "cedolini");
const scelteVoci = () => savedMapping("voci", ["voci"]);

function abbinaColonne() {
  for (const slot of Object.keys(files)) {
    const f = files[slot];
    if (!f) continue;
    if (slot !== "f24") {
      righeMap[slot] = matchColumns(f.headers, CAMPI_RIGHE, savedMapping("righe-voce", f.headers), { loose: true }).mapping;
      const persona = matchColumns(f.headers, CAMPI_PERSONA, savedMapping("righe", f.headers), { loose: true }).mapping;
      f.aRighe = aRighe(f.rows, righeMap[slot], persona);
    }
    mapping[slot] = matchColumns(f.headers, campi(slot), savedMapping(chiaveSalvata(slot), f.headers), { loose: true }).mapping;
  }
  abbinaVoci();
}
function abbinaVoci() {
  const per = new Map(), scelte = scelteVoci();
  for (const slot of ["mese", "prima"]) {
    const f = files[slot];
    if (!f?.aRighe) continue;
    for (const v of elencoVoci(f.rows, righeMap[slot], f.decimalComma, scelte)) {
      const c = per.get(v.codice);
      if (c) c.righe += v.righe; else per.set(v.codice, v);
    }
  }
  voci = [...per.values()].sort((a, b) => !!a.campo - !!b.campo || b.righe - a.righe);
}
const etichetta = (k) => t(`f_${k}`);

function disegnaColonne() {
  const f = files.mese;
  $("passo-colonne").hidden = !f;
  if (!f) return;
  const manca = !mapping.mese.matricola || (files.prima && !mapping.prima.matricola);
  const utili = campi("mese"), n = utili.filter((c) => mapping.mese[c.key]).length;
  $("colonne-sub").textContent = manca ? t("colonneMatricola") : t("colonneTutte", { n, tot: utili.length });
  $("passo-colonne").classList.toggle("fatta", !manca && !voci.some((v) => !v.campo));
  if (manca) $("colonne-box").open = true;
  const riga = (slot, c, tipo, scelta) => `<label class="abbina${scelta ? "" : " manca"}"><span>${esc(etichetta(c.key))}</span>
    <select class="s-select" data-slot="${slot}" data-tipo="${tipo}" data-key="${c.key}">${opzione("", t("nonPresente"), scelta || "")}
    ${files[slot].headers.filter(Boolean).map((h) => opzione(h, h, scelta)).join("")}</select></label>`;
  $("mappa").innerHTML = Object.keys(files).filter((s) => files[s]).map((s) => `<h4>${esc(files[s].name)}</h4>`
    + (s === "f24" ? "" : CAMPI_RIGHE.filter((c) => files[s].aRighe || righeMap[s][c.key] || c.key === "voce").map((c) => riga(s, c, "voce", righeMap[s][c.key])).join(""))
    + campi(s).map((c) => riga(s, c, "colonna", mapping[s][c.key])).join("")).join("");
  const aVoci = voci.length > 0;
  $("voci").hidden = !aVoci;
  if (!aVoci) return;
  const restano = voci.filter((v) => !v.campo).length;
  $("voci-sub").textContent = restano ? t("vociSub", { n: restano }) : t("vociOk", { n: voci.length });
  $("voci-mappa").innerHTML = voci.map((v, i) => `<label class="abbina${v.campo ? "" : " manca"}"><span>${esc(v.codice)}${v.nome && v.nome !== v.codice ? ` ${esc(v.nome)}` : ""}
    <small>${esc(t("voceRighe", { n: i18n.number(v.righe) }))}</small></span><select class="s-select" data-voce="${i}">${opzione("", t("voceDaAbbinare"), v.campo)}${opzione("-", t("voceNonServe"), v.campo)}
    ${CAMPI_VOCE.map((c) => opzione(c.key, etichetta(c.key), v.campo)).join("")}</select></label>`).join("");
}
$("mappa").addEventListener("change", (e) => {
  const { slot, tipo, key } = e.target.dataset, f = files[slot];
  if (tipo === "voce") {
    righeMap[slot] = { ...righeMap[slot], [key]: e.target.value };
    rememberMapping("righe-voce", f.headers, righeMap[slot], { device: true });
    abbinaColonne();
  } else {
    mapping[slot] = { ...mapping[slot], [key]: e.target.value };
    rememberMapping(chiaveSalvata(slot), f.headers, mapping[slot], { device: true });
  }
  cambiato();
});
$("voci-mappa").addEventListener("change", (e) => {
  const v = voci[+e.target.dataset.voce];
  v.campo = e.target.value;
  rememberMapping("voci", ["voci"], { ...scelteVoci(), [v.codice]: v.campo }, { device: true });
  cambiato();
});
function cambiato() { risultato = null; $("risultati").hidden = true; leggiTutto(); disegnaGriglia(); }

// ---- reading ----------------------------------------------------------------------------------------
function righe(slot, meseFisso, note) {
  const f = files[slot];
  let rows, virgola = f.decimalComma;
  if (f.aRighe) { rows = inCedolini(f.rows, righeMap[slot], mapping[slot], voci, virgola); virgola = false; }
  else rows = applyMapping(f.rows, mapping[slot]);
  rows = rows.filter((r) => slot === "f24" || String(r.matricola ?? "").trim() !== "").map((r) => {
    const n = normalizzaMese(r.mese);
    if (String(r.mese ?? "").trim() && !n) note.mesi++;
    return { evento: "", superminimo_assorbibile: "", ...r, cliente: String(r.cliente ?? "").trim(), mese: n || meseFisso };
  });
  return normalizza(rows, virgola, note.valori);
}
const assentiDi = (slot) => {
  const f = files[slot], c = files[slot].aRighe ? voci.map((v) => v.campo) : [];
  const vuote = new Set(f.aRighe ? [] : colonneVuote(applyMapping(f.rows, mapping[slot])));
  return CAMPI_CEDOLINI.map((x) => x.key).filter((k) => vuote.has(k) || (!mapping[slot][k] && !(f.aRighe && c.includes(k))));
};

// Reads the files, finds the month and proposes the clients' settings; the checks wait for the button.
function leggiTutto() {
  letti = null;
  disegnaColonne();
  const pronto = files.mese && mapping.mese.matricola && (!files.prima || mapping.prima.matricola);
  $("passo-clienti").hidden = !pronto;
  if (!pronto) return;
  const note = { mesi: 0, valori: [] };
  const grezze = righe("mese", "", note), mesi = [...new Set(grezze.map((r) => r.mese).filter(Boolean))].sort();
  if (mesi.length && !meseAMano) $("mese").value = mesi.at(-1);
  const mese = $("mese").value;
  grezze.forEach((r) => { r.mese ||= mese; });
  const daPrima = files.prima ? righe("prima", mesePrima(mese), note) : [];
  const corr = grezze.filter((r) => r.mese === mese);
  const prec = [...daPrima, ...grezze].filter((r) => r.mese === mesePrima(mese));
  const f24 = files.f24 ? righe("f24", mese, note).filter((r) => r.mese === mese) : [];
  // the previous month may be in the same file: then it lacks the same columns
  letti = { mese, mesi, corr, prec, f24, note, assenti: assentiDi("mese"), assentiPrima: assentiDi(files.prima ? "prima" : "mese") };
  clienti = proponi(corr, CCNL, { ...CFG, mese }, lavoro.clienti);
  disegnaClienti();
}

// ---- clients ----------------------------------------------------------------------------------------
function disegnaClienti() {
  const da = { file: "daFile", minimi: "daMinimi", nessuno: "daNessuno", salvato: "daSalvato" };
  $("clienti").innerHTML = clienti.map((c, i) => `<div class="cliente" data-i="${i}">
    <div class="chi"><b>${esc(nomeCliente(c.nome))}</b><small>${esc(t("cCedolini", { n: i18n.number(c.cedolini) }))}</small>
      <small class="${c.da === "nessuno" ? "attento" : ""}">${esc(t(da[c.da]))}</small>${c.stimato ? `<small class="attento">${esc(t("stimato"))}</small>` : ""}</div>
    <label class="contratto">${esc(t("cContratto"))}<select class="s-select" data-k="ccnl">${CONTRATTI.map((k) => opzione(k, NOMI_CCNL[k], c.ccnl)).join("")}</select></label>
    <label>${esc(t("cMedia"))}<input type="number" min="0" step="0.1" data-k="media_semestre" value="${c.media_semestre}"></label>
    <label>${esc(t("cOggi"))}<input type="number" min="0" step="1" data-k="dipendenti" value="${c.dipendenti}"></label>
    <label class="spunta"><input type="checkbox" data-k="fis"${c.fis ? " checked" : ""}>${esc(t("cFis"))}</label></div>`).join("");
  $("passo-clienti").classList.toggle("fatta", clienti.length > 0 && clienti.every((c) => !c.stimato && c.da !== "nessuno"));
}
$("clienti").addEventListener("change", (e) => {
  const c = clienti[+e.target.closest(".cliente").dataset.i], k = e.target.dataset.k;
  c[k] = k === "ccnl" ? e.target.value : k === "fis" ? e.target.checked : Math.max(0, Number(e.target.value) || 0);
  if (k === "ccnl") c.da = "salvato";
  if (k === "media_semestre") c.stimato = false;
  if (!c.stimato) lavoro.ricordaClienti([c]);               // an estimate is never remembered as if it were confirmed
  disegnaClienti();
  $("clienti").querySelector(`[data-i="${clienti.indexOf(c)}"] [data-k="${k}"]`).focus();
  if (risultato) controlla(false);
});
$("mese").addEventListener("change", () => { if (!$("mese").value) return; meseAMano = true; cambiato(); });
$("soglia").addEventListener("change", () => { if (risultato) controlla(false); });

// ---- checks -----------------------------------------------------------------------------------------
function controlla(vai = true) {
  messaggio("");
  if (!letti) return;
  const { mese, corr, prec, f24, assenti, assentiPrima } = letti;
  if (!corr.length) { messaggio(t("eVuoto", { mese, mesi: letti.mesi.join(", ") || "–" })); return; }
  try {
    const cfg = { ...CFG, mese, soglia: Number($("soglia").value) || 0, posizioni: posizioni(clienti), colonne_assenti: assenti, colonne_assenti_prima: assentiPrima };
    const r = esegui(corr, prec, f24, CCNL, cfg);
    const giro = lavoro.registraGiro(mese, clienti.map((c) => c.nome), r.anomalie);
    risultato = { ...r, giro, nov: prossimaTranche(corr, CCNL, cfg), cfg, perMatricola: new Map(corr.map((x) => [`${x.cliente}\u0001${x.matricola}`, x])) };
    mostrate = PAGINA;
    if (vai) for (const f of ["f-cerca", "f-cliente", "f-controllo", "f-stato"]) $(f).value = "";
    mostra();
    if (vai) { $("risultati").scrollIntoView({ behavior: dolce(), block: "start" }); $("h-esito").focus({ preventScroll: true }); }
  } catch (e) { messaggio(e.message); }
}
$("esegui").addEventListener("click", () => controlla());

// ---- results ----------------------------------------------------------------------------------------
const formato = (a, v) => {
  if (v == null || v === "") return "–";
  if (typeof v !== "number") return v === "valido" ? t("valido") : String(v);
  const n = (d) => i18n.number(v, d).replace(/^-/, "−");
  if (a.controllo === "C05") return t("giorni", { n: n(2) });
  if (a.controllo === "C14") return t("giorni", { n: n(Number.isInteger(v) ? 0 : 1) });
  return a.controllo === "C18" ? t("ore", { n: n(2) }) : i18n.money(v);
};
const statoDi = (a) => lavoro.stato(risultato.cfg.mese, a);
const chiusa = (a) => statoDi(a).stato === "accettata";

function avvisi() {
  const { mesi, valori } = letti.note, out = [];
  if (esempio) out.push([t("esempioNota"), false]);
  if (!lavoro.salvato && !esempio) out.push([t("lavoroNonSalvato"), true]);
  if (valori.length) {
    const l = valori.slice(0, 4).map((v) => `${v.matricola || "F24"}, ${etichetta(v.campo)}: «${v.valore.slice(0, 30)}»`).join("; ");
    out.push([t("eValori", { n: valori.length, l }), true]);
  }
  if (mesi) out.push([t("eMeseIlleggibile", { n: mesi }), true]);
  const conta = new Map();
  letti.corr.forEach((r) => { const k = `${r.cliente}\u0001${r.matricola}`; conta.set(k, (conta.get(k) || 0) + 1); });
  const doppi = [...conta.values()].filter((n) => n > 1).length;
  if (doppi) out.push([t("eDoppi", { n: doppi }), true]);
  if (!letti.prec.length) out.push([t("eSenzaMese"), false]);
  return out;
}

function mostra() {
  if (!risultato) return;
  const { anomalie, giro, cfg, nov } = risultato, corr = letti.corr;
  $("risultati").hidden = false;
  $("risultati").classList.toggle("fatta", anomalie.every(chiusa));
  const nomi = clienti.map((c) => c.nome);
  const scelte = (id, tutto, voci_) => { const v = $(id).value; $(id).innerHTML = opzione("", tutto, v) + voci_.map(([k, n]) => opzione(k, n, v)).join(""); };
  // a client with an empty name cannot be told from "all": one client only, so the filter is not needed
  scelte("f-cliente", t("tuttiClienti"), nomi.filter(Boolean).map((c) => [c, nomeCliente(c)]));
  scelte("f-controllo", t("tuttiControlli"), CODICI.filter((k) => anomalie.some((a) => a.controllo === k)).map((k) => [k, `${k} ${testo(k).nome}`]));
  scelte("f-stato", t("tuttiStati"), [["aperte", t("aperte")], ...STATI.map((s) => [s, t(`s_${s}`)])]);
  esito(); elenco();
  $("avvisi").innerHTML = avvisi().map(([x, forte]) => `<p class="avviso${forte ? " forte" : ""}">${esc(x)}</p>`).join("");
  document.title = `${t("brand")} ${cfg.mese}`;

  const fatti = CODICI.filter((k) => risultato.svolti[k] > 0).length;
  $("copertura-sub").textContent = t("coperturaSub", { f: fatti, tot: CODICI.length });
  $("copertura").innerHTML = `<thead><tr><th class="l">${esc(t("hControllo"))}</th><th>${esc(t("hFatti"))}</th><th class="l">${esc(t("hNonFatti"))}</th></tr></thead><tbody>` + coperture()
    .map(([k, n, motivi]) => `<tr><td class="l">${k} ${esc(testo(k).nome)}</td><td>${n ? i18n.number(n) : "–"}</td><td class="l${motivi ? " no" : ""}">${esc(motivi || (n ? "" : t("nessunCaso")))}</td></tr>`).join("") + "</tbody>";

  $("riepilogo").innerHTML = `<thead><tr><th class="l">${esc(t("hControllo"))}</th>${nomi.map((c) => `<th>${esc(nomeCliente(c))}</th>`).join("")}<th>${esc(t("hTotale"))}</th></tr></thead><tbody>`
    + riepilogo(nomi).filter((r) => r.at(-1)).map((r) => `<tr>${r.map((x, i) => (i ? `<td>${i === r.length - 1 ? `<b>${x}</b>` : x || "–"}</td>` : `<td class="l">${esc(x)}</td>`)).join("")}</tr>`).join("") + "</tbody>";
  $("tranche").hidden = !nov.length;
  $("novembre").innerHTML = `<thead><tr><th class="l">${esc(t("hCliente"))}</th>${["hDal", "hDipendenti", "hAumento", "hAssorbito", "hDaPagare"].map((k) => `<th>${esc(t(k))}</th>`).join("")}</tr></thead><tbody>`
    + tranche(nomi).map(([c, dal, n, a, s, d]) => `<tr><td class="l">${esc(c)}</td><td>${esc(dal)}</td><td>${n}</td><td>${i18n.money(a)}</td><td>${i18n.money(s)}</td><td><b>${i18n.money(d)}</b></td></tr>`).join("") + "</tbody>";
  $("stampa-meta").textContent = `${t("stampaTitolo", { mese: cfg.mese })}. ${t("stampaMeta", { oggi: new Date().toLocaleDateString(i18n.lang === "it" ? "it-IT" : "en-GB"), n: filtrate().length })}`;
}
function esito() {
  const { anomalie, giro } = risultato, aperte = anomalie.filter((a) => !chiusa(a));
  const guardare = new Set(anomalie.filter((a) => a.matricola).map((a) => `${a.cliente}\u0001${a.matricola}`)).size;
  $("h-esito").textContent = anomalie.length ? t("esito", { n: i18n.number(anomalie.length), c: i18n.number(guardare), tot: i18n.number(letti.corr.length) }) : t("esitoZero", { tot: i18n.number(letti.corr.length) });
  const alta = aperte.filter((a) => a.priorita === "alta").length;
  $("esito-sub").textContent = [!anomalie.length ? "" : aperte.length ? t("esitoAperte", { a: alta, m: aperte.length - alta, x: anomalie.length - aperte.length }) : t("esitoChiuse"),
    giro.rifatto && giro.risolte ? t("esitoRisolte", { n: giro.risolte }) : ""].filter(Boolean).join(" ");
  $("risultati").classList.toggle("fatta", !aperte.length);
  disegnaGriglia();
}
const coperture = () => CODICI.map((k) => [k, risultato.svolti[k], Object.entries(risultato.saltati[k] ?? {}).map(([m, n]) => {
  const [tipo, x] = m.split(":");
  const perche = tipo === "qualifica" ? t(`q_${x}`) : t(`q_${tipo}`, { x: x ? etichetta(x) : "" });
  return tipo === "f24" || (tipo === "colonna" && !risultato.svolti[k]) ? perche : `${perche} (${n})`;
}).join("; ")]);
const riepilogo = (nomi) => CODICI.map((k) => {
  const n = nomi.map((c) => risultato.anomalie.filter((a) => a.controllo === k && a.cliente === c).length);
  return [`${k} ${testo(k).nome}`, ...n, risultato.anomalie.filter((a) => a.controllo === k).length];
});
const tranche = (nomi) => nomi.flatMap((c) => {
  const s = risultato.nov.filter((r) => r.cliente === c), tot = (f) => Math.round(s.reduce((x, r) => x + r[f], 0) * 100) / 100;
  return s.length ? [[nomeCliente(c), s[0].dal, s.length, tot("aumento"), tot("assorbito"), tot("da_pagare")]] : [];
});

function filtrate() {
  const q = $("f-cerca").value.trim().toLowerCase(), fc = $("f-cliente").value, fk = $("f-controllo").value, fs = $("f-stato").value;
  const l = risultato.anomalie.filter((a) => (!fc || a.cliente === fc) && (!fk || a.controllo === fk) && (!q || a.matricola.toLowerCase().includes(q))
    && (!fs || (fs === "aperte" ? !chiusa(a) : statoDi(a).stato === fs)));
  return l.map((a, i) => [a, i]).sort(([a, i], [b, j]) => (a.priorita === "alta" ? 0 : 1) - (b.priorita === "alta" ? 0 : 1) || i - j).map(([a]) => a);
}
let visibili = [];
const classe = (a) => `segn ${a.priorita === "alta" ? "alta" : "media"}${chiusa(a) ? " chiusa" : ""}`;
function elenco() {
  visibili = filtrate();
  const riga = (a, i) => `<details class="${classe(a)}" data-i="${i}"><summary><span class="punto"></span>
    <span class="chi"><b>${esc(a.matricola || "F24")}</b><small>${esc(nomeCliente(a.cliente))}</small></span>
    <span class="cosa">${esc(testo(a.controllo).nome)} <small>${a.controllo}</small></span>
    <span class="num a" data-nome="${esc(t("hAtteso"))}">${esc(formato(a, a.atteso))}</span><span class="num t" data-nome="${esc(t("hTrovato"))}">${esc(formato(a, a.trovato))}</span>
    <span class="stato">${esc(t(`s_${statoDi(a).stato}`))}</span></summary><div class="dentro"></div></details>`;
  $("segnalazioni").innerHTML = visibili.length
    ? `<div class="testa-segn" aria-hidden="true"><span></span><span>${esc(t("hMatricola"))}</span><span>${esc(t("hControllo"))}</span><span class="num">${esc(t("hAtteso"))}</span><span class="num">${esc(t("hTrovato"))}</span><span class="stato">${esc(t("hStato"))}</span></div>`
      + visibili.slice(0, mostrate).map(riga).join("")
    : `<p class="avviso">${esc(risultato.anomalie.length ? t("nessunaFiltro") : t("nessuna"))}</p>`;
  const restano = visibili.length - mostrate;
  $("altre").hidden = restano <= 0;
  $("altre").textContent = t("altre", { n: Math.min(PAGINA, restano) });
  $("segna-tutte").innerHTML = opzione("", t("segnaTutte", { n: visibili.length }), "") + STATI.map((s) => opzione(s, t(`s_${s}`), "")).join("");
  $("segna-tutte").disabled = !visibili.length;
}

// What a check read on that payslip, so that whoever fixes it does not have to open the file.
const EURO_NO = new Set(["part_time", "scatti_n", "ferie_maturate", "ferie_godute", "ferie_residuo", "ratei_13", "ratei_14", "preavviso_giorni", "malattia_evento_n",
  "permessi_maturati", "permessi_goduti", "permessi_residuo", "giorni_lavoro_anno"]);
const SOMME = ["tredicesima", "quattordicesima", "ferie_liquidate", "assenza_trattenuta", "malattia_inps", "malattia_carenza", "maternita_inps", "integrazione_datore",
  "bonus_cuneo", "trattamento_integrativo"];
function suggerimento(a) {
  const manca = SOMME.filter((k) => letti.assenti.includes(k));
  if (a.controllo === "C06" && manca.length) return t("suggC06", { v: manca.map(etichetta).join(", ") });
  if (["C11", "C12", "C20"].includes(a.controllo) && letti.assenti.includes("data_cessazione")) return t("suggUscita");
  if (["C03", "C18"].includes(a.controllo) && clienti.find((c) => c.nome === a.cliente)?.stimato) return t("suggStima");
  return "";
}
function dentro(a, i) {
  const r = risultato.perMatricola.get(`${a.cliente}\u0001${a.matricola}`), s = statoDi(a), aiuto = suggerimento(a);
  const extra = a.controllo === "C06" ? [...SOMME] : [];
  const valori = r ? [...SERVE[a.controllo], ...extra].filter((k) => r[k] != null && r[k] !== "" && !(extra.includes(k) && !r[k])).map((k) => `<dt>${esc(etichetta(k))}</dt><dd>${esc(typeof r[k] === "number" ? (EURO_NO.has(k) ? i18n.number(r[k], Number.isInteger(r[k]) ? 0 : 2) : i18n.money(r[k])) : String(r[k]))}</dd>`).join("") : "";
  return `<div><h4>${esc(t("cosaFare"))}</h4><p>${esc(testo(a.controllo).cosa_fare)}.</p>${aiuto ? `<p class="avviso">${esc(aiuto)}</p>` : ""}
    ${s.riaperta ? `<p class="avviso forte">${esc(t("riaperta"))}</p>` : ""}
    <fieldset class="scelte"><legend class="s-visually-hidden">${esc(t("hStato"))}</legend>${STATI.map((x) => `<label><input type="radio" name="s${i}" value="${x}"${x === s.stato ? " checked" : ""}>${esc(t(`s_${x}`))}</label>`).join("")}</fieldset>
    <label class="nota"><span class="s-visually-hidden">${esc(t("nota"))}</span><textarea maxlength="2000" placeholder="${esc(t("notaEsempio"))}">${esc(s.nota)}</textarea></label>
    ${s.nota ? `<p class="nota-stampa">${esc(t("nota"))}: ${esc(s.nota)}</p>` : ""}</div>
    <div>${valori ? `<h4>${esc(t("valoriUsati"))}</h4><dl>${valori}</dl>` : ""}</div>`;
}
const riempi = (d) => { if (!d.querySelector(".dentro").innerHTML) d.querySelector(".dentro").innerHTML = dentro(visibili[+d.dataset.i], d.dataset.i); };
$("segnalazioni").addEventListener("toggle", (e) => { if (e.target.open && e.target.matches(".segn")) riempi(e.target); }, true);
$("segnalazioni").addEventListener("change", (e) => {
  const d = e.target.closest(".segn"), a = visibili[+d.dataset.i];
  lavoro.segna(risultato.cfg.mese, a, e.target.matches("textarea") ? { nota: e.target.value } : { stato: e.target.value });
  lavoro.salva();
  d.className = classe(a);
  d.querySelector(".stato").textContent = t(`s_${statoDi(a).stato}`);
  esito();
});
$("segna-tutte").addEventListener("change", (e) => {
  if (!e.target.value) return;
  visibili.forEach((a) => lavoro.segna(risultato.cfg.mese, a, { stato: e.target.value }));
  lavoro.salva(); esito(); elenco();
});
const rifiltra = () => { mostrate = PAGINA; detto(""); elenco(); disegnaGriglia(); };
["f-cliente", "f-controllo", "f-stato"].forEach((f) => $(f).addEventListener("change", rifiltra));
$("f-cerca").addEventListener("input", rifiltra);
$("altre").addEventListener("click", () => { mostrate += PAGINA; elenco(); });

// ---- the grid: one square per payslip ---------------------------------------------------------------
function disegnaGriglia() {
  const g = $("griglia"), gruppi = letti?.corr.length ? clienti.map((c) => [c.nome, letti.corr.filter((r) => r.cliente === c.nome)]) : null;
  g.classList.toggle("vuota", !gruppi);
  $("legenda").hidden = !risultato;
  $("griglia-nota").textContent = risultato ? t("grigliaPiena") : gruppi ? "" : t("grigliaVuota");
  if (!gruppi) { g.innerHTML = `<div class="celle" data-colonne="16">${'<i class="q"></i>'.repeat(160)}</div>`; colonneCelle(); return; }
  const peggio = new Map();
  for (const a of risultato?.anomalie ?? []) {
    const k = `${a.cliente}\u0001${a.matricola}`, v = chiusa(a) ? 1 : a.priorita === "alta" ? 3 : 2;
    peggio.set(k, Math.max(peggio.get(k) || 0, v));
  }
  const q = $("f-cerca").value.trim(), fc = $("f-cliente").value;
  g.innerHTML = gruppi.map(([nome, l], i) => `<div class="gruppo"><button type="button" data-c="${i}" aria-pressed="${!!fc && fc === nome}"${risultato ? "" : " disabled"}>${esc(nomeCliente(nome))}, ${esc(t("cCedolini", { n: l.length }))}</button>
    <div class="celle" aria-hidden="true" data-colonne="${Math.min(24, Math.max(8, Math.ceil(Math.sqrt(l.length * 2.4))))}">${l.slice(0, 1500).map((r) => {
      const v = peggio.get(`${nome}\u0001${r.matricola}`) || 0;
      return `<i class="q ${risultato ? ["bene", "chiuso", "media", "alta"][v] : ""}${q && q === r.matricola ? " scelto" : ""}" data-m="${esc(r.matricola)}" title="${esc(r.matricola)}"></i>`;
    }).join("")}</div></div>`).join("");
  colonneCelle();
}
// set through the CSSOM: the page's security policy allows no inline style
const colonneCelle = () => document.querySelectorAll("[data-colonne]").forEach((e) => e.style.setProperty("--colonne", e.getAttribute("data-colonne")));
$("griglia").addEventListener("click", (e) => {
  if (!risultato) return;
  const cella = e.target.closest("[data-m]"), b = e.target.closest(".gruppo")?.querySelector("button");
  if (!b) return;
  const nome = clienti[+b.dataset.c].nome;
  $("f-cliente").value = !cella && $("f-cliente").value === nome ? "" : nome;
  $("f-cerca").value = cella ? cella.dataset.m : "";
  $("f-controllo").value = $("f-stato").value = "";
  rifiltra();
  if (cella) { $("segnalazioni").scrollIntoView({ behavior: dolce(), block: "center" }); const d = $("segnalazioni").querySelector(".segn"); if (d) d.open = true; }
});

// ---- out: message, Excel, print ----------------------------------------------------------------------
$("copia").addEventListener("click", async () => {
  const l = filtrate().filter((a) => !chiusa(a));
  if (!l.length) { detto(t("copiaNulla")); return; }
  const righeMsg = clienti.map((c) => c.nome).concat(risultato.anomalie.map((a) => a.cliente)).filter((c, i, x) => x.indexOf(c) === i).flatMap((c) => {
    const sue = l.filter((a) => a.cliente === c);
    return sue.length ? ["", nomeCliente(c), ...sue.map((a) => { const nota = statoDi(a).nota;
      return `- ${t("msgRiga", { m: a.matricola || "F24", k: testo(a.controllo).nome.toLowerCase(), a: formato(a, a.atteso), t: formato(a, a.trovato), f: `${testo(a.controllo).cosa_fare}.` })}${nota ? ` ${t("nota")}: ${nota}` : ""}`; })] : [];
  });
  try { await navigator.clipboard.writeText([t("msgTitolo", { mese: risultato.cfg.mese }), ...righeMsg].join("\n")); detto(t("copiata", { n: l.length })); } catch { detto(t("copiaFallita")); }
});
$("stampa").addEventListener("click", () => print());
let aperti = [];
addEventListener("beforeprint", () => { if (!risultato) return; mostrate = Infinity; elenco(); $("stampa-meta").textContent = `${t("stampaTitolo", { mese: risultato.cfg.mese })}. ${t("stampaMeta", { oggi: new Date().toLocaleDateString(i18n.lang === "it" ? "it-IT" : "en-GB"), n: visibili.length })}`;
  aperti = [...document.querySelectorAll(".segn")]; aperti.forEach((d) => { riempi(d); d.open = true; }); });
addEventListener("afterprint", () => { if (!risultato) return; mostrate = PAGINA; elenco(); });

$("scarica-xlsx").addEventListener("click", () => {
  const { anomalie, cfg } = risultato, nomi = clienti.map((c) => c.nome);
  const priorita = (p) => (i18n.lang === "en" ? { alta: "high", media: "medium" }[p] : p), valore = (v) => (v === "valido" ? t("valido") : v ?? "");
  const bytes = writeXlsx([
    { name: t("xSegnalazioni"), widths: [12, 14, 30, 48, 10, 14, 14, 12, 48, 14, 36], rows: [["hMatricola", "hCliente", "hControllo", "hDescrizione", "hPriorita", "hAtteso", "hTrovato", "hDifferenza", "hCosa", "hStato", "hNote"].map((k) => t(k)),
      ...anomalie.map((a) => { const s = statoDi(a); return [a.matricola || "F24", a.cliente, `${a.controllo} ${testo(a.controllo).nome}`, testo(a.controllo).descrizione, priorita(a.priorita), valore(a.atteso), valore(a.trovato),
        a.differenza == null ? "" : Math.round(a.differenza * 10000) / 10000, testo(a.controllo).cosa_fare, t(`s_${s.stato}`), s.nota]; })] },
    { name: t("xPerCliente"), widths: [36, ...nomi.map(() => 14), 10], rows: [[t("hControllo"), ...nomi.map(nomeCliente), t("hTotale")], ...riepilogo(nomi)] },
    { name: t("xCopertura"), widths: [36, 18, 70], rows: [[t("hControllo"), t("hFatti"), t("hNonFatti")], ...coperture().map(([k, n, m]) => [`${k} ${testo(k).nome}`, n, m || (n ? "" : t("nessunCaso"))])] },
    { name: t("xNovembre"), widths: [16, 12, 12, 14, 14, 14], rows: [["hCliente", "hDal", "hDipendenti", "hAumento", "hAssorbito", "hDaPagare"].map((k) => t(k)), ...tranche(nomi)] },
    { name: t("xClienti"), widths: [24, 42, 26, 18, 14, 46], rows: [["hCliente", "cContratto", "cMedia", "cOggi", "cFis", "hNote"].map((k) => t(k)), ...clienti.map((c) => [nomeCliente(c.nome), NOMI_CCNL[c.ccnl], c.media_semestre, c.dipendenti, c.fis ? "x" : "", c.stimato ? t("stimato") : ""])] },
    { name: t("xParametri"), widths: [34, 52], rows: [[t("xParametri"), ""], [t("xMese"), cfg.mese], [t("xSoglia"), cfg.soglia], [t("xData"), new Date().toISOString().slice(0, 10)], [t("xFonte"), "https://github.com/D0M3N1C0X/controlli-cedolini"]] },
  ]);
  download(bytes, `${i18n.lang === "it" ? "segnalazioni" : "flags"}_${cfg.mese}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
});

// ---- saved work ---------------------------------------------------------------------------------------
$("lavoro-salva").addEventListener("click", () => download(mio.esporta(), "controlli-cedolini-lavoro.json", "application/json"));
$("lavoro-apri").addEventListener("click", () => $("lavoro-file").click());
$("lavoro-file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const n = mio.importa(await f.text());
    detto(t("lavoroAperto", { c: n.clienti, s: n.segnalazioni }), "lavoro-detto");
    if (letti && !esempio) { const c = !!risultato; leggiTutto(); if (c) controlla(false); }
  } catch { detto(t("lavoroErrato"), "lavoro-detto"); }
});
let conferma = false;
$("lavoro-cancella").addEventListener("click", (e) => {
  if (!conferma) { conferma = true; e.target.textContent = t("lavoroConferma"); return; }
  conferma = false; e.target.textContent = t("lavoroCancella");
  mio.cancella();
  try { Object.keys(memoria).filter((k) => /^strumenti\.colonne\.(cedolini|f24|righe|righe_voce|righe-voce|voci)\./.test(k)).forEach((k) => memoria.removeItem(k)); } catch { /* blocked storage */ }
  detto(t("lavoroCancellato"), "lavoro-detto");
  if (letti && !esempio) nuoviFile();
});

i18n.apply(); scriviNomi(); disegnaGriglia();
// off in the page until here: on a slow connection a click before the rules arrive would do nothing
["scegli", "esempio", "file-mese", "file-prima", "file-f24", "lavoro-apri"].forEach((id) => { $(id).disabled = false; });
i18n.onChange(() => { scriviNomi(); disegnaColonne(); if (letti) disegnaClienti(); if (risultato) mostra(); else disegnaGriglia(); messaggio(""); });

// After the first visit the page opens without a network too; always the newest version when there is one.
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => { /* works anyway */ });
