# Herdr HUD: piano di sviluppo

**Italiano** · [English](PIANO.en.md)

Riferimento: [SPECIFICHE.md](SPECIFICHE.md). Fasi 0-4 concluse il 29/12/2026. Della fase 5 mancano installazione e prova nella sessione vera.

## Struttura prevista

```
herdr_hud/
├── docs/
├── extension/          herdr-hud@caprowsky.github.io
│   ├── metadata.json
│   ├── extension.js    avvio e arresto
│   ├── herdrClient.js  lettura del socket
│   ├── transcripts.js  lettura dei transcript di Claude Code
│   ├── activity.js     token, sparkline e attese, senza dipendenze da GNOME
│   ├── async.js        promesse per le chiamate asincrone di Gio
│   ├── model.js        dal JSON ai conteggi, senza dipendenze da GNOME
│   ├── hud.js          unisce dati, finestre, preferenze e barra
│   ├── windowTracker.js  finestre di Herdr App
│   ├── bar.js          barra, clic e trascinamento
│   ├── placement.js    calcolo della posizione, senza dipendenze da GNOME
│   ├── strings.js     testi in inglese e in italiano, senza dipendenze da GNOME
│   ├── prefs.js
│   ├── stylesheet.css
│   └── schemas/
├── tests/
│   ├── run.sh          test dei moduli e copertura
│   ├── session/run.sh  requisiti in una GNOME Shell isolata
│   └── session/media.sh  schermate e GIF nelle due lingue
├── install.sh          installazione e rimozione
└── pack.sh             zip per release ed extensions.gnome.org
```

## Fasi

- [x] **0. Preparazione.** `git init`, `.gitignore`, primo commit e branch `feat/hud`. Il repository remoto è su GitHub.
- [x] **1. Dati.** Prima i test, poi `model.js` e `herdrClient.js`. Casi: quattro stati, nessun agente, terminale senza agente, JSON non valido, socket assente, timeout.
  *Fatto quando* i conteggi coincidono con `herdr-app ls`.
- [x] **2. Barra minima.** Compare e sparisce con Herdr, si nasconde quando Herdr è la finestra attiva o c'è uno schermo intero, mostra gli indicatori, il clic apre l'app.
  *Fatto quando* R1-R4 e R6-R9 passano nella sessione di prova.
- [x] **3. Posizione.** Prima i test di `placement.js`, poi trascinamento, due monitor e salvataggio. Casi: monitor scollegato, risoluzione cambiata, barra oltre il bordo.
  *Fatto quando* passa R5.
- [x] **4. Preferenze.** Finestra con le opzioni del paragrafo 5 delle specifiche.
- [ ] **5. Installazione.** `install.sh`, attivazione, logout e login, prova nella sessione vera insieme a dash-to-panel.
  *Fatto quando* passano tutti i requisiti e, dopo dieci cicli di attivazione e disattivazione, il log non riporta errori.
- [x] **6. Indicatori geek (0.2.0).** Token al secondo con sparkline, attesa più lunga, subagenti.
  *Fatto quando* passano i test dei moduli e la sessione di prova, anche con dash-to-panel.
- [x] **7. Due lingue (0.3.0).** Interfaccia in italiano e in inglese, `url` e descrizione in inglese in `metadata.json`, `pack.sh`, schermate e GIF nelle due lingue.
  *Fatto quando* la sessione di prova passa in entrambe le lingue.
- [x] **7b. Requisiti di extensions.gnome.org (0.3.1).** Identificativo definitivo, pulizia immediata in `disable()`, controllo con `shexli`.
  *Fatto quando* `shexli` non segnala nulla sullo zip della release.
- [ ] **8. extensions.gnome.org.** Lettura completa del codice, invio dello zip e risposte alla revisione.

## Prove

- **Automatiche**: `model.js`, `placement.js`, `herdrClient.js`, `activity.js`, `transcripts.js` e `strings.js` con `gjs`, usando un socket e transcript finti. Copertura minima dell'80% su questi moduli.
- **Sessione separata**: `tests/session/run.sh [cartella screenshot]` avvia GNOME Shell headless con HOME, bus e socket propri, due monitor virtuali e finestre finte, e verifica R1-R10. Con `SESSION_LANG=it` la sessione è in italiano, altrimenti in inglese. Con `DASH_TO_PANEL=1` carica anche una copia di dash-to-panel. Le due varianti vanno lanciate una dopo l'altra: insieme sovraccaricano la macchina e i tempi saltano. Per una prova a mano c'è `gnome-shell --devkit` (pacchetto `mutter-dev-bin`).
- **Manuali**: due monitor, finestra massimizzata, minimizzata e su un altro spazio di lavoro, schermo intero, blocco e sblocco dello schermo.

## Rischi

| Rischio | Contromisura |
|---|---|
| Un errore disturba la Shell | Sessione separata prima dell'installazione; `gnome-extensions disable herdr-hud@caprowsky.github.io` per spegnerla |
| Un aggiornamento di Herdr cambia il formato dei dati | Controllo della risposta e messaggio «dati non disponibili» |
| Conflitto con dash-to-panel, che può stare in alto su ogni monitor | Posizione calcolata dall'area libera del monitor, non da un'altezza fissa |
| Una nuova versione di GNOME non è compatibile | Versione 50 dichiarata in `metadata.json`, nuova prova prima di ogni passaggio |

## Scelte fatte durante lo sviluppo

- La barra si nasconde anche nella panoramica attività, dove coprirebbe il campo di ricerca.
- Sta sopra le finestre ma sotto notifiche, menu e pannello.
- Il totale conta i terminali con un agente; i sotto-agenti non si aggiungono.

## Prossimi passi (fase 5)

1. `./install.sh`, poi logout e login. Per tornare indietro: `./install.sh --remove`.
2. Controllare con la vera Herdr App che la classe della finestra sia `herdr-app` (la barra compare) e ripetere le prove manuali.
3. Controllare il log: `journalctl --user -b -g herdr-hud`.
