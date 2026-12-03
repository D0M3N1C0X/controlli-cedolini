# Il conguaglio di fine anno: metodo

Come `src/conguaglio.py` rifà il conguaglio IRPEF di dicembre 2026 sui dipendenti dell'anno intero, e come leggerne
il risultato. Il risultato è nella sezione 7 del [rapporto](../report/rapporto.md), il dettaglio per dipendente in
[report/conguaglio.csv](../report/conguaglio.csv), le regole e il loro stato in [fonti.md](fonti.md) (F24-F29,
F43-F47, S08-S14). La procedura del mese è nella [guida operativa](guida-operativa.md#dicembre-il-conguaglio).
English: [docs/en/year-end-adjustment.md](en/year-end-adjustment.md). Non è consulenza del lavoro né fiscale.

## Perché serve

Ogni mese il software trattiene una stima. Per decidere detrazioni, cuneo e trattamento integrativo deve sapere il
reddito dell'anno, che a gennaio non sa: lo stima dall'imponibile del mese per le mensilità del contratto (S09) e
riconosce le detrazioni per un dodicesimo (S08). Tredicesima e quattordicesima hanno una ritenuta a parte, con gli
scaglioni ragguagliati al mese e senza detrazioni (F28). A dicembre il reddito è noto, e il sostituto rifà il conto
sull'anno (art. 23 c. 3 DPR 600/1973, nel testo in vigore fino al 31 dicembre 2026, F29 e F43). La differenza va
in busta: si trattiene, si restituisce, o si divide in rate.

Il conguaglio sbagliato non si vede nei controlli del mese: torna con se stesso. Si vede a maggio, nel 730 del
dipendente, o in un controllo dell'Agenzia delle entrate sul sostituto. Per questo va rifatto da fuori, con un conto
indipendente dal software.

## Il calcolo

Per ogni dipendente, sui cedolini da gennaio a dicembre 2026 e sulle mensilità aggiuntive:

| Grandezza | Come si ottiene | Fonte |
|---|---|---|
| Giorni di lavoro | Dal 1° gennaio, o dall'assunzione, al 31 dicembre | F25 |
| Imponibile dell'anno | Imponibili mensili + tredicesima e quattordicesima meno i loro contributi (aliquota del cliente, C03) | F05, F14 |
| Ritenute operate | Ritenute dei mesi + quelle di tredicesima e quattordicesima, a scaglioni mensili senza detrazioni | F24, F28 |
| Cuneo erogato | Somme dei mesi + quelle sulle mensilità aggiuntive, con la percentuale della stima del mese | F26, S13 |
| Trattamento integrativo erogato | Dodicesimi dei mesi | F27 |
| Imposta netta dell'anno | Imposta lorda sull'imponibile dell'anno − detrazione art. 13 − ulteriore detrazione, entrambe × giorni / 365 | F24-F26, F44 |
| Somma del cuneo spettante | Imponibile dell'anno × percentuale sul reddito rapportato all'anno, fino a 20.000 € | F26 |
| Trattamento integrativo spettante | Fino a 1.200 € × giorni / 365, con le condizioni di capienza | F27 |

Il conguaglio di ogni voce è la differenza fra spettante e già trattenuto o erogato. È lo stesso calcolo che C21
controlla alla cessazione (`regole.conguaglio_cessazione`), fatto il 31 dicembre per tutti: un test lo rifà a mano
per un dipendente.

**L'effetto sul netto** di dicembre è −IRPEF del conguaglio + cuneo + trattamento integrativo. Positivo vuol dire a
favore del dipendente.

**Le rate.** Un recupero della somma del cuneo sopra 60 € si divide in dieci rate uguali (L. 207/2024, art. 1 c. 7,
F44); un recupero del trattamento integrativo sopra 60 € in otto (D.L. 3/2020, art. 1 c. 3, F45). Sotto, si
recupera in una volta.

**L'incapienza.** Se il netto di dicembre non basta per il debito (contando dei recuperi solo la prima rata), il
dipendente può versare la differenza al sostituto o autorizzarlo a trattenerla sulle retribuzioni dopo, con
l'interesse dello 0,50% al mese; quello che non si trattiene si comunica (F43). Il modulo è nei
[template](../templates/it/scelta-incapienza.md).

## Le cause

Le cause si sommano, ma un professionista deve poter dire al dipendente perché in una frase. Il modulo ne assegna
una, la prima che vale in quest'ordine (S14):

| Causa | Quando | Il meccanismo | Segno tipico |
|---|---|---|---|
| Assunto nel 2026 | Meno di 365 giorni | La stima del mese proietta il reddito su 14 mensilità intere: il reddito vero è più basso, e detrazioni e trattamento integrativo più alti | A credito |
| Passaggio di livello o part-time | Un evento registrato nell'anno | La stima cambia a metà anno: i mesi prima e quelli dopo usano redditi diversi | Tutti e due |
| Soglia del cuneo o del trattamento integrativo | Il conguaglio di una delle due voci non è zero | La stima mensile e il reddito vero cadono in fasce diverse (8.500, 15.000, 20.000, 28.000 €) | Tutti e due |
| Reddito oltre 28.000 € | Imponibile dell'anno nel secondo scaglione | Tredicesima e quattordicesima sono trattenute al 23% degli scaglioni mensili; l'anno le tassa al 33% | A debito, sempre |
| Straordinari | Almeno un mese con straordinari | Il mese con straordinari proietta un reddito più alto su tutto l'anno | Piccolo, tutti e due |
| Arrotondamenti | Nessuna delle precedenti | Le stime tornano con l'anno a meno di qualche euro | Vicino a zero |

## Come leggerlo

- **Il debito del secondo scaglione si sa da gennaio.** Non è un errore del software: è la regola della ritenuta
  sulle mensilità aggiuntive. Si avvisa il dipendente prima della busta di dicembre.
- **Un credito grosso per chi è assunto nell'anno è normale.** Un credito grosso per chi c'è da gennaio no: va
  cercata la voce che lo spiega.
- **Le rate non sono una scelta.** Sopra 60 € la legge le impone: un recupero in un'unica soluzione sopra soglia è
  un errore.
- **Prima del conguaglio, i dati che il software non ha.** Altri rapporti nell'anno, familiari a carico, oneri:
  vanno chiesti al dipendente ([template](../templates/it/richiesta-dati-conguaglio.md)). Senza, il conto è giusto
  per il cedolino e sbagliato per la persona.

## Cosa non sa fare

- **Familiari, oneri, altri redditi, un secondo sostituto** (S11). Il conguaglio cambia con questi dati, e il modulo
  non li ha.
- **Le addizionali regionale e comunale.** Si trattengono nell'anno dopo e il modello non le calcola.
- **Il 2027.** Dal 1° gennaio 2027 l'art. 23 DPR 600/1973 non è più in vigore e la regola passa al testo unico
  versamenti e riscossione (F46); l'ulteriore detrazione dell'art. 1 c. 6 L. 207/2024 è abrogata dal testo unico
  delle imposte sui redditi (F47). Gli articoli che le sostituiscono non sono stati letti: il conguaglio 2027 va
  ricontrollato sulle nuove regole prima di usare questo modulo.
