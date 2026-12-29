# Herdr HUD: piano di sviluppo

Riferimento: [SPECIFICHE.md](SPECIFICHE.md). Fasi 0 e 1 concluse il 29/12/2026.

## Struttura prevista

```
herdr_hud/
├── docs/
├── extension/          herdr-hud@herdr.local
│   ├── metadata.json
│   ├── extension.js    avvio e arresto
│   ├── herdrClient.js  lettura del socket
│   ├── model.js        dal JSON ai conteggi, senza dipendenze da GNOME
│   ├── bar.js          barra, clic e trascinamento
│   ├── placement.js    calcolo della posizione, senza dipendenze da GNOME
│   ├── prefs.js
│   ├── stylesheet.css
│   └── schemas/
├── tests/
└── install.sh          installazione e rimozione
```

## Fasi

- [x] **0. Preparazione.** `git init`, `.gitignore`, primo commit e branch `feat/hud`. Il repository è solo locale: non ha ancora un remoto.
- [x] **1. Dati.** Prima i test, poi `model.js` e `herdrClient.js`. Casi: quattro stati, nessun agente, terminale senza agente, JSON non valido, socket assente, timeout.
  *Fatto quando* i conteggi coincidono con `herdr-app ls`.
- [ ] **2. Barra minima.** Compare e sparisce con Herdr, si nasconde quando Herdr è la finestra attiva o c'è uno schermo intero, mostra gli indicatori, il clic apre l'app.
  *Fatto quando* R1-R4 e R6-R9 passano nella sessione di prova.
- [ ] **3. Posizione.** Prima i test di `placement.js`, poi trascinamento, due monitor e salvataggio. Casi: monitor scollegato, risoluzione cambiata, barra oltre il bordo.
  *Fatto quando* passa R5.
- [ ] **4. Preferenze.** Finestra con le opzioni del paragrafo 5 delle specifiche.
- [ ] **5. Installazione.** `install.sh`, attivazione, logout e login, prova nella sessione vera insieme a dash-to-panel.
  *Fatto quando* passano tutti i requisiti e, dopo dieci cicli di attivazione e disattivazione, il log non riporta errori.

## Prove

- **Automatiche**: `model.js`, `placement.js` e `herdrClient.js` con `gjs`, usando un socket finto. Copertura minima dell'80% su questi moduli.
- **Sessione separata**: `gnome-shell --devkit`, per non rischiare il desktop in uso. Richiede il pacchetto `mutter-dev-bin`, installato (50.1).
- **Manuali**: due monitor, finestra massimizzata, minimizzata e su un altro spazio di lavoro, schermo intero, blocco e sblocco dello schermo.

## Rischi

| Rischio | Contromisura |
|---|---|
| Un errore disturba la Shell | Sessione separata prima dell'installazione; `gnome-extensions disable herdr-hud@herdr.local` per spegnerla |
| Un aggiornamento di Herdr cambia il formato dei dati | Controllo della risposta e messaggio «dati non disponibili» |
| Conflitto con dash-to-panel, presente in alto su entrambi i monitor | Posizione calcolata dall'area libera del monitor, non da un'altezza fissa |
| Una nuova versione di GNOME non è compatibile | Versione 50 dichiarata in `metadata.json`, nuova prova prima di ogni passaggio |

## Ripresa dopo il riavvio

1. Aprire Herdr e Claude Code in `~/docker/personal/herdr_hud`.
2. Scrivere: «leggi docs/SPECIFICHE.md e docs/PIANO.md e parti dalla fase 0».
