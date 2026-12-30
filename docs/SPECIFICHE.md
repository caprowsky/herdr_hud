# Herdr HUD: specifiche

**Italiano** · [English](SPECIFICHE.en.md)

Stato: specifiche scritte il 29/12/2026 e aggiornate il 30/12/2026 (0.3.0), sviluppo in corso: vedi [PIANO.md](PIANO.md).
Soluzione scelta: **ipotesi A, estensione di GNOME Shell**.

## 1. Obiettivo

Una barra sottile e semitrasparente nella parte alta del monitor, sopra le altre finestre, che dice a colpo d'occhio come stanno gli agenti di Herdr e se c'è qualcosa da fare. Un clic apre Herdr App.

## 2. Requisiti

| # | Requisito | Come si verifica |
|---|---|---|
| R1 | È attiva da quando si apre Herdr App a quando la si chiude, salvo R8 e R9 | Apertura e chiusura dell'app, entro 2 secondi |
| R2 | È una barra sottile, non una pillola | Altezza di 26 px, angoli squadrati in alto, attaccata al bordo inferiore del pannello |
| R3 | Sta sopra le altre finestre senza spostarle | Con una finestra massimizzata, la sua dimensione non cambia |
| R4 | È semitrasparente | Lo sfondo si intravede e il testo resta leggibile su sfondi chiari e scuri |
| R5 | È posizionabile nella parte alta | Si trascina in orizzontale e su un altro monitor; la posizione resta dopo il riavvio |
| R6 | Mostra gli indicatori del paragrafo 4 | I numeri coincidono con quelli di Herdr App |
| R7 | Un clic in qualsiasi punto apre Herdr App | Funziona con finestra coperta, minimizzata o in un altro spazio di lavoro |
| R8 | Si nasconde quando la finestra attiva è Herdr App | Passando da Herdr a un'altra finestra la barra ricompare, e viceversa |
| R9 | Si nasconde sul monitor con una finestra a schermo intero | Video e presentazione a schermo intero; all'uscita ricompare |
| R10 | È in italiano e in inglese | Segue la lingua del sistema (inglese se non è una delle due); la scelta nelle preferenze prevale e vale subito |

## 3. Aspetto

```
══════════════════ pannello di Ubuntu (dash-to-panel) ══════════════════
        │ Herdr   4 agenti   ● 1 al lavoro   ▲ 2 per te   ✓ 1 finito │
        └────────────────────────────────────────────────────────────┘
```

- **Posizione iniziale**: al centro, subito sotto il pannello, sul monitor principale.
- **Larghezza**: segue il contenuto. In alternativa, dalle preferenze, tutta la larghezza del monitor.
- **Sfondo**: scuro, opacità 55%, che sale al 90% al passaggio del mouse.
- **Azioni per te**: se il numero è maggiore di zero, l'indicatore diventa ambra. Nessun lampeggio.
- **Accessibilità**: ogni stato ha simbolo e testo, non solo il colore.
- **Trascinamento**: parte dopo 8 px di movimento, così non si confonde con il clic.

La barra copre 26 px della finestra sottostante, e lì i clic vanno al HUD. È il motivo per cui la larghezza iniziale segue il contenuto: a tutta larghezza coprirebbe schede e pulsanti delle finestre massimizzate.

## 4. Indicatori

| Indicatore | Significato | Stato in Herdr |
|---|---|---|
| Agenti | Totale degli agenti aperti | tutti i terminali con un agente |
| Al lavoro | Stanno lavorando | `working` |
| **Per te** | Fermi in attesa di una tua risposta o autorizzazione | `blocked` |
| Attesa più lunga | Accanto a «Per te», da un minuto in su: `▲ 1 per te · 4m` | da quando il HUD vede `blocked` |
| Subagenti | Subagenti attivi | `sub_agents` di Herdr (terminali avviati con `hc run`) più i subagenti di Claude Code |
| Finiti | Hanno finito e non li hai ancora guardati | `done` |
| Token al secondo | Token prodotti da Claude Code: media dell'ultimo minuto e andamento degli ultimi 4 | transcript di Claude Code |
| In pausa | Fermi, già visti; nascosto all'inizio, attivabile | `idle` |
| Spazi | Numero di spazi aperti; nascosto all'inizio, attivabile | elenco `spaces` |

Gli indicatori a zero si nascondono, tranne il totale. Se Herdr non risponde, la barra mostra «dati non disponibili» e non lascia a schermo numeri vecchi.

## 5. Funzionamento

- **Dati**: socket locale `~/.config/herdr-app/herdr-app.sock`, richiesta `{"ls": true}`. Risponde con spazi, schede e terminali, ciascuno con `app` e `status`. Lettura ogni 2 secondi, asincrona, con timeout di 1 secondo e mai due richieste insieme.
- **Transcript**: ogni 5 secondi `find` elenca i file `.jsonl` di `~/.claude/projects` modificati negli ultimi 5 minuti e il HUD ne legge solo le righe nuove, al massimo 1 MB per file. Usa orario, identificativo, token e fine turno; il testo non viene conservato né registrato. Se nessun indicatore visibile ne ha bisogno, la lettura si ferma.
- **Limiti dei transcript**: contano tutte le sessioni di Claude Code, anche fuori da Herdr, tranne quelle di servizio di claude-mem. I token arrivano a risposta conclusa, quindi la linea può restare piatta durante una risposta lunga. Un subagente interrotto resta contato fino a 5 minuti; uno fermo su un comando più lungo di 5 minuti smette di esserlo.
- **Attesa**: Herdr non dice da quando un agente è bloccato, quindi il conto riparte se il HUD o Herdr App si riavviano.
- **Presenza dell'app**: finestra con classe `herdr-app` (`StartupWMClass` di `herdr-app.desktop`). A finestra chiusa la lettura si ferma, anche se gli agenti restano vivi in `herdr-core`.
- **Visibilità**: la barra si vede se Herdr App è aperta, non è la finestra attiva, non c'è una finestra a schermo intero sul monitor della barra e la panoramica attività è chiusa.
- **Overlay**: elemento disegnato dalla Shell, senza riservare spazio sullo schermo.
- **Clic**: la Shell attiva la finestra esistente. Il HUD non avvia una seconda copia dell'app.
- **Preferenze**: monitor, posizione orizzontale, larghezza, opacità, lingua, indicatori visibili.
- **Lingua**: i testi delle due lingue sono in `strings.js`. In automatico vale la prima lingua del sistema che è tradotta, altrimenti l'inglese. Anche `install.sh` segue la lingua del sistema.

## 6. Vincoli

- GNOME Shell 50 su Wayland, Ubuntu 26.04. Altre versioni non sono dichiarate compatibili.
- Il HUD legge soltanto: non invia comandi agli agenti e non modifica i file di Herdr.
- Tutto resta in locale, senza rete. I nomi di schede e progetti non vengono registrati nei log.
- Alla disattivazione rimuove elementi grafici, timer e segnali.

## 7. Fuori dalla prima versione

Elenco degli agenti al passaggio del mouse, clic su un singolo agente, costi, PR e ticket di Cockpit, suoni e notifiche.

## 8. Decisioni confermate il 29/12/2026

1. **Forma**: striscia sottile («a righetta»).
2. **Herdr in primo piano**: la barra si nasconde mentre si usa Herdr e torna quando si passa a un'altra finestra.
3. **Schermo intero**: la barra si nasconde sul monitor in cui c'è una finestra a schermo intero.
