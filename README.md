# Agenda interventi

App web per telefono e PC: si inseriscono cliente, telefono, indirizzo e intervento e l'appuntamento finisce subito sul Google Calendar condiviso della squadra, con l'indirizzo cliccabile che apre Google Maps.

Sono due pezzi:

- **`Code.gs`**: lo script Google che scrive sul calendario. Gira sull'account di chi possiede il calendario.
- **`index.html`** + **`manifest.webmanifest`**: l'app che usano tutti, pubblicata su GitHub Pages. Il manifest (con le icone già incorporate) serve per installarla come app su PC e telefono.

La configurazione si fa una volta sola e richiede circa 10 minuti.

---

## 1. Trova l'ID del calendario condiviso

1. Apri Google Calendar **dal computer**.
2. Nella colonna a sinistra, passa sul calendario condiviso → **⋮** → **Impostazioni e condivisione**.
3. Scorri fino a **Integra calendario** e copia l'**ID calendario** (finisce con `@group.calendar.google.com`).

L'account che userai al punto 2 deve poter **apportare modifiche agli eventi** su quel calendario.

## 2. Installa lo script Google

1. Vai su <https://script.google.com> → **Nuovo progetto**. Rinominalo "Agenda interventi".
2. Cancella il contenuto e incolla tutto `Code.gs`.
3. Nella sezione `CONFIG` in alto compila:
   - `CALENDAR_ID`: l'ID copiato prima
   - `PIN`: un codice per la squadra (meglio 6 o più cifre)
   - `TECNICI` (facoltativo): nomi e colore dell'evento per ciascuno
   - `INTERVENTI`: i pulsanti rapidi che compaiono nell'app
4. Salva (icona del dischetto).
5. In alto scegli la funzione **testCollegamento** → **Esegui** → **Rivedi autorizzazioni**.
   Google mostrerà "Google non ha verificato questa app": è normale, lo script è tuo. Premi **Avanzate** → **Vai a Agenda interventi** → **Consenti**.
   Nel registro deve comparire `OK: collegato al calendario "…"`.
6. **Esegui il deployment** → **Nuovo deployment** → ingranaggio → **App web**:
   - Esegui come: **il tuo account** (Me)
   - Chi ha accesso: **Chiunque**
7. Premi **Esegui il deployment** e copia l'**URL dell'app web** (finisce con `/exec`).

"Chiunque" serve perché i colleghi non devono fare login: senza il PIN giusto lo script non scrive e non legge niente.

## 3. Pubblica l'app su GitHub Pages

I file sono già in questo repository. Resta solo da attivare Pages:

1. **Settings → Pages** → Source: **Deploy from a branch** → `main` / `(root)` → **Save**.
2. Dopo un minuto o due l'app è su <https://mank1989.github.io/agenda-interventi/>.

Il `Code.gs` di questo repository è solo il modello. **Non salvare qui il PIN o l'ID del calendario**: il repository è pubblico. Compilali solo dentro Apps Script.

## 4. Collega il tuo telefono e invita i colleghi

1. Apri l'app → pulsante impostazioni in alto a destra.
2. Inserisci il tuo nome, l'URL `/exec` e il PIN → **Prova e salva**.
3. Sotto compare **Invita i colleghi** → **Copia** e manda il link su WhatsApp.
   Chi lo apre è già collegato: deve solo scrivere il suo nome.
4. Installala come app, così si apre nella sua finestra con la sua icona:
   - **PC con Chrome o Edge**: icona di installazione nella barra degli indirizzi, oppure menu → **Installa Agenda interventi** / **App → Installa questo sito come app**. Poi la trovi nel menu Start e la puoi aggiungere alla barra delle applicazioni.
   - **Android (Chrome)**: menu ⋮ → **Installa app** o **Aggiungi a schermata Home**.
   - **iPhone (Safari)**: Condividi → **Aggiungi alla schermata Home**. Su iPhone l'app della Home non vede il collegamento fatto in Safari: aprila dall'icona, impostazioni → incolla il link di accesso nel campo **Link di accesso**.

Il collegamento si fa una volta per ogni dispositivo (anche su ogni PC): basta aprire il link di accesso.

## Da PC

Con la finestra larga l'app mostra il modulo a sinistra e i prossimi interventi a destra. L'elenco si carica da solo, si aggiorna ogni pochi minuti e subito dopo ogni salvataggio.

- **Invio** passa al campo successivo
- **Ctrl+Invio** (⌘+Invio su Mac) salva l'intervento

## Come appare sul calendario

- **Titolo**: `Cliente · Intervento (Tecnico)`
- **Luogo**: l'indirizzo. Toccandolo nell'app Google Calendar si apre Maps.
- **Descrizione**: telefono, indirizzo con link a Maps, link "Avvia il navigatore fin qui", intervento, note, chi l'ha inserito.
- **Colore**: quello del tecnico, se l'hai impostato in `TECNICI`.
- Quando un intervento viene segnato **fatto** dall'app, il titolo diventa `✓ Cliente · …`.

Gli eventi risultano creati dall'account che ha installato lo script; chi li ha inseriti è scritto nella descrizione ("Inserito da …").

## Se cambi qualcosa nello script

Dopo ogni modifica a `Code.gs` (PIN, tecnici, pulsanti): **Esegui il deployment → Gestisci deployment → matita → Versione: Nuova versione → Esegui il deployment**. L'URL resta lo stesso.
Se cambi il PIN, rimanda ai colleghi il nuovo link di accesso.

## Senza script

Se l'app non è collegata funziona lo stesso in modo semplificato: il pulsante diventa **Apri in Google Calendar** e apre un evento già compilato. Si sceglie il calendario condiviso e si preme Salva.

## Problemi frequenti

| Messaggio | Cosa fare |
|---|---|
| PIN errato | Controlla il PIN nell'app e in `CONFIG.PIN` |
| Script non raggiungibile | L'URL deve finire con `/exec` e l'accesso deve essere "Chiunque" |
| Calendario non trovato | Controlla `CALENDAR_ID` e i permessi dell'account sul calendario |
| Le modifiche allo script non si vedono | Serve un deployment con "Nuova versione" |
