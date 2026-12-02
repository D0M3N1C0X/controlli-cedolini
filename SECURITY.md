# Sicurezza

**controlli-cedolini** è un progetto di portfolio: controlli prima dell'invio su cedolini **sintetici**, con un
rapporto, un foglio di calcolo e uno strumento nel browser. Non contiene dati personali reali e non è un servizio.

## Segnalare un problema

In privato, non con una issue pubblica:
**[Segnala una vulnerabilità](https://github.com/D0M3N1C0X/controlli-cedolini/security/advisories/new)** (scheda
*Security*). Scrivi che cosa hai eseguito e che cosa è successo. Lo mantiene una persona sola: risposta entro una
settimana.

## Che cosa regge

- **Lo strumento nel browser tiene il file sul tuo computer.** Gira nella pagina: il file che carichi è letto dal
  browser e non viene inviato da nessuna parte; la pagina scarica solo i propri file, dallo stesso sito.
- **La pipeline legge solo i propri file** e le fonti ufficiali indicate in `docs/fonti.md`, con la data di lettura.
- **Le dipendenze sono fissate** e ogni prodotto viene ricostruito e confrontato in CI, quindi un pacchetto cambiato
  si vede come un file cambiato. CodeQL analizza il codice e i workflow a ogni modifica; Dependabot propone le
  correzioni di sicurezza.

## Che cosa non prova a fare

- Non è un prodotto da usare su cedolini veri senza una verifica propria: il punto è il metodo.
- Non è consulenza del lavoro, previdenziale o fiscale.
