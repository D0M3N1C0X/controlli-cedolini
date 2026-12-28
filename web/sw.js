// Senza rete la pagina si apre dall'ultima copia; con la rete si usa sempre la versione nuova. Qui passano solo i file della
// pagina: i cedolini dell'utente non sono richieste di rete e non arrivano mai in questa memoria.
const COPIA = "controlli-cedolini";
const PAGINA = ["./", "app.js", "lingua.js", "campi.js", "voci.js", "clienti.js", "lavoro.js", "controlli.js", "stile.css", "inputs.json", "testi.json",
  "design/strumenti.css", "design/i18n.js", "design/table.js", "design/values.js", "design/xlsx.js", "design/fonts/cabin.woff2", "cedolini.csv", "f24.csv",
  "modello_cedolini.csv", "modello_f24.csv"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(COPIA).then((c) => c.addAll(PAGINA)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(COPIA).then((c) => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? Response.error())));
});
