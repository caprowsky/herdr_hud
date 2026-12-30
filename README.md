<div align="center">

**Italiano** · [English](README.en.md) · [Sito](https://caprowsky.github.io/herdr_hud/it/)

<img src="docs/img/it/banner.png" alt="Herdr HUD: gli agenti di Herdr, a colpo d'occhio, sopra ogni finestra" width="100%">

# Herdr HUD

**Una barra sottile per GNOME Shell che dice come stanno gli agenti di Herdr App e se qualcuno aspetta te.**

![Versione 0.3.1](https://img.shields.io/badge/versione-0.3.1-b0455f?style=flat-square)
[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-blue?style=flat-square)](LICENSE)
![GNOME Shell 50](https://img.shields.io/badge/GNOME%20Shell-50-4a86cf?style=flat-square&logo=gnome&logoColor=white)
![Ubuntu 26.04](https://img.shields.io/badge/Ubuntu-26.04-e95420?style=flat-square&logo=ubuntu&logoColor=white)
![Wayland](https://img.shields.io/badge/sessione-Wayland-ffbc00?style=flat-square&logo=wayland&logoColor=white)
![JavaScript con GJS](https://img.shields.io/badge/JavaScript-GJS-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Test: 51 sui moduli, 23 in sessione](https://img.shields.io/badge/test-51%20moduli%20%2B%2023%20sessione-2ea44f?style=flat-square)
![Copertura minima 80%](https://img.shields.io/badge/copertura%20minima-80%25-2ea44f?style=flat-square)

[Che cosa mostra](#che-cosa-mostra) ·
[Installazione](#installazione) ·
[Preferenze](#preferenze) ·
[Come funziona](#come-funziona) ·
[Sviluppo](#sviluppo)

</div>

---

Quando più agenti lavorano insieme, il tempo si perde sugli agenti fermi ad aspettare una risposta. Herdr HUD tiene i conteggi in alto sullo schermo mentre lavori in un'altra finestra: se un agente ha bisogno di te, l'indicatore diventa ambra. **Un clic sulla barra apre Herdr App.**

<p align="center">
<img src="docs/img/it/bar-idle.png" alt="Barra semitrasparente sopra una finestra massimizzata" width="700"><br>
<sub><b>A riposo</b>: sfondo al 55%, la finestra sotto si intravede</sub>
</p>
<p align="center">
<img src="docs/img/it/bar-hover.png" alt="Barra quasi opaca al passaggio del mouse" width="700"><br>
<sub><b>Con il mouse sopra</b>: sfondo al 90%</sub>
</p>

<p align="center"><img src="docs/media/it/click.gif" alt="Un clic sulla barra apre Herdr App; tornando all'editor la barra ricompare" width="700"></p>

- **Non sposta niente.** È alta 26 px, sta sopra le finestre e non ne cambia la dimensione.
- **Sparisce quando non serve**: mentre usi Herdr, a schermo intero, nella panoramica attività.
- **Va dove vuoi.** Si trascina in orizzontale e su un altro monitor, e ricorda la posizione.
- **Parla italiano e inglese.** Segue la lingua del sistema, oppure scegli tu nelle preferenze.
- **Legge soltanto.** Non invia comandi agli agenti, non modifica i file di Herdr e non usa la rete.

> [!NOTE]
> **Stato del progetto.** Le funzioni della 0.3.1 sono complete e provate in una GNOME Shell isolata. Il [piano](docs/PIANO.md) tiene ancora aperta la fase 5: installazione e prova nella sessione vera.

## Che cosa mostra

| Indicatore | Significato | All'inizio |
|:--|:--|:-:|
| `4 agenti` | Totale degli agenti aperti | visibile |
| `● 1 al lavoro` | Stanno lavorando | visibile |
| **`▲ 2 per te · 4m`** | Aspettano una tua risposta o autorizzazione; accanto, l'attesa più lunga, da un minuto in su | visibile |
| `⑂ 1 subagente` | Subagenti attivi, di Herdr e di Claude Code | visibile |
| `✓ 1 finito` | Hanno finito e non li hai ancora guardati | visibile |
| `⚡ 10 tok/s ▁▁▂▁▃▅▂█` | Token prodotti da Claude Code: media dell'ultimo minuto e andamento degli ultimi 4 | visibile |
| `‖ 1 in pausa` | Fermi, già visti | nascosto |
| `1 spazio` | Spazi aperti in Herdr | nascosto |

Gli indicatori a zero si nascondono, tranne il totale. Ogni stato ha un simbolo e un testo, non solo un colore.

Se Herdr non risponde, la barra lo dice e non lascia a schermo numeri vecchi:

<p align="center"><img src="docs/img/it/no-data.png" alt="La barra con il messaggio «dati non disponibili»" width="620"></p>

## Installazione

Servono **GNOME Shell 50 su Wayland**, Herdr App, `python3` e i comandi `gsettings` e `glib-compile-schemas`. Il progetto è provato su Ubuntu 26.04; altre versioni di GNOME non sono dichiarate compatibili.

**Dallo zip**: dall'[ultima release](https://github.com/caprowsky/herdr_hud/releases/latest) scarica `herdr-hud@caprowsky.github.io.shell-extension.zip`. Non usare «Source code (zip)», che GitHub aggiunge da solo: contiene il repository, non l'estensione pronta. Poi:

```bash
gnome-extensions install --force herdr-hud@caprowsky.github.io.shell-extension.zip
```

Dopo il nuovo accesso, attivala con `gnome-extensions enable herdr-hud@caprowsky.github.io`.

Dalla 0.3.1 l'identificativo è cambiato. Se avevi una versione precedente, togli quella vecchia (le preferenze restano):

```bash
gnome-extensions disable herdr-hud@herdr.local
rm -r ~/.local/share/gnome-shell/extensions/herdr-hud@herdr.local
```

**Dal codice**, con attivazione automatica:

```bash
git clone https://github.com/caprowsky/herdr_hud.git
cd herdr_hud
./install.sh
```

Poi **esci dalla sessione e rientra**: su Wayland la Shell non si può riavviare. La barra compare quando apri Herdr App e passi a un'altra finestra.

| Per… | Comando |
|:--|:--|
| aggiornare | `git pull && ./install.sh`, poi logout e login |
| spegnerla | `gnome-extensions disable herdr-hud@caprowsky.github.io` |
| riaccenderla | `gnome-extensions enable herdr-hud@caprowsky.github.io` |
| rimuoverla, preferenze comprese | `./install.sh --remove` |

## Preferenze

```bash
gnome-extensions prefs herdr-hud@caprowsky.github.io
```

<table>
<tr>
<td width="46%"><img src="docs/img/it/preferences.png" alt="Finestra delle preferenze di Herdr HUD"></td>
<td valign="top">

| Opzione | Valori | Iniziale |
|:--|:--|:--|
| Monitor | principale o uno dei collegati | principale |
| Posizione orizzontale | 0–100% | 50% |
| Tutta la larghezza | sì / no | no |
| Opacità dello sfondo | 20–100% | 55% |
| Lingua | automatica, English o Italiano | automatica |
| Indicatori | uno per uno | vedi [sopra](#che-cosa-mostra) |

La barra e questa finestra sono **in italiano e in inglese**. In automatico seguono la lingua del sistema, e usano l'inglese se non è tra queste due. La scelta vale subito.

Monitor e posizione si cambiano anche trascinando la barra. Il trascinamento parte dopo 8 px, così non si confonde con il clic. Se il monitor scelto è scollegato, la barra torna sul principale.

</td>
</tr>
</table>

**Sul secondo monitor**, dopo il trascinamento:

<img src="docs/img/it/second-monitor.png" alt="Due monitor: la barra è in alto su quello di destra" width="100%">

**A tutta larghezza**, con i soli indicatori «Agenti» e «Spazi». In questa forma copre anche schede e pulsanti delle finestre massimizzate:

<img src="docs/img/it/full-width.png" alt="La barra occupa tutta la larghezza del monitor" width="100%">

## Come funziona

### Architettura

```mermaid
flowchart LR
    subgraph fonti["Fonti locali, in sola lettura"]
        sock[("Socket di<br/>Herdr App")]
        jsonl[("Transcript di<br/>Claude Code")]
        wins["Finestre<br/>della Shell"]
    end

    subgraph ext["Estensione herdr-hud@caprowsky.github.io"]
        client["herdrClient.js<br/>ogni 2 s"]
        trans["transcripts.js<br/>ogni 5 s"]
        track["windowTracker.js"]
        model["model.js<br/>conteggi e testi"]
        act["activity.js<br/>token e attese"]
        hud{{"hud.js<br/>coordina tutto"}}
        place["placement.js<br/>posizione"]
        bar["bar.js<br/>la barra"]
    end

    prefs["prefs.js"] --> gs[("GSettings")]

    sock --> client --> model --> hud
    jsonl --> trans --> act --> hud
    wins --> track --> hud
    gs <--> hud
    hud <--> place
    hud --> bar
    bar -. "clic e trascinamento" .-> hud

    classDef puro fill:#d7f3ea,stroke:#2b8a6e,color:#123c30
    classDef centro fill:#ffe3a8,stroke:#b87900,color:#3d2900
    class model,act,place puro
    class hud centro
```

I moduli in verde non dipendono da GNOME: contengono i calcoli e si provano senza avviare la Shell.

### Quando si vede la barra

```mermaid
flowchart LR
    A{"Herdr App<br/>è aperta?"} -- no --> OFF["Nascosta,<br/>letture ferme"]
    A -- sì --> B["<b>Vale almeno una di queste?</b><br/>• Herdr App è la finestra attiva<br/>• la prima lettura non è conclusa<br/>• la panoramica attività è aperta<br/>• schermo intero sul monitor della barra"]
    B -- sì --> H["Nascosta"]
    B -- no --> V["Visibile"]

    classDef on fill:#d7f3ea,stroke:#2b8a6e,color:#123c30
    classDef off fill:#f6d5de,stroke:#b0455f,color:#4a1526
    class V on
    class H,OFF off
```

### Una lettura, passo per passo

```mermaid
sequenceDiagram
    participant P as HerdrPoller
    participant S as Socket di Herdr
    participant H as hud.js
    participant T as TranscriptReader
    participant B as Barra

    loop ogni 2 secondi, mai due richieste insieme
        P->>S: {"ls": true}
        alt risposta valida entro 1 secondo
            S-->>P: spazi, schede, terminali
            P->>H: conteggi
            H->>T: snapshot()
            T-->>H: token e subagenti
            H->>B: indicatori aggiornati
        else timeout, socket assente o formato non valido
            P->>H: null
            H->>B: «dati non disponibili»
        end
    end
```

### Dati e riservatezza

| Fonte | Percorso | Che cosa ne usa |
|:--|:--|:--|
| Herdr App | `~/.config/herdr-app/herdr-app.sock` | stato dei terminali, numero di spazi, subagenti |
| Claude Code | `~/.claude/projects/**/*.jsonl` modificati negli ultimi 5 minuti | orario, identificativo, token e fine turno |

Il testo delle conversazioni non viene conservato né registrato nei log. Se «Token al secondo» e «Subagenti» sono disattivati, i transcript non vengono letti. `HERDR_APP_HOME` e `CLAUDE_CONFIG_DIR`, se presenti nell'ambiente della Shell, cambiano le due cartelle.

<details>
<summary><b>Limiti da conoscere</b></summary>
<br>

- I token contano **tutte** le sessioni di Claude Code, anche fuori da Herdr, tranne quelle di servizio di claude-mem.
- I token arrivano a risposta conclusa: durante una risposta lunga la linea può restare piatta.
- Herdr non dice da quando un agente è bloccato: l'attesa si conta da quando il HUD lo vede e riparte se il HUD o Herdr App si riavviano.
- Un subagente di Claude Code interrotto resta contato fino a 5 minuti; uno fermo su un comando più lungo di 5 minuti smette di esserlo.
- I clic sui 26 px coperti dalla barra vanno al HUD, non alla finestra sotto.

</details>

## Sviluppo

```text
herdr_hud/
├── extension/          il codice dell'estensione
│   ├── extension.js    avvio e arresto
│   ├── hud.js          unisce dati, finestre, preferenze e barra
│   ├── bar.js          aspetto, clic e trascinamento
│   ├── herdrClient.js  lettura del socket di Herdr
│   ├── transcripts.js  lettura dei transcript di Claude Code
│   ├── windowTracker.js  finestre di Herdr App
│   ├── model.js · activity.js · placement.js   calcoli, senza GNOME
│   ├── strings.js      testi in inglese e in italiano
│   ├── prefs.js        finestra delle preferenze
│   └── schemas/        chiavi di GSettings
├── tests/              test dei moduli
│   └── session/        prova dei requisiti in una GNOME Shell isolata
├── docs/               sito (GitHub Pages), specifiche, piano e immagini
├── install.sh          installazione e rimozione
├── pack.sh             zip per release ed extensions.gnome.org
└── LICENSE             licenza MIT
```

### Test

```bash
tests/run.sh                                  # 51 test dei moduli e copertura (minimo 80%)
tests/session/run.sh /tmp/shots               # 23 prove in una GNOME Shell headless in inglese, con screenshot
SESSION_LANG=it tests/session/run.sh /tmp/shots   # le stesse, in italiano
DASH_TO_PANEL=1 tests/session/run.sh /tmp/shots   # le stesse, insieme a dash-to-panel
tests/session/media.sh                        # rifà schermate e GIF nelle due lingue (ffmpeg e ImageMagick)
```

La prova di sessione usa HOME, bus e socket propri, due monitor virtuali e finestre finte: **non tocca il desktop in uso**. Verifica i requisiti R1–R10 delle specifiche e dieci cicli di attivazione e disattivazione. Le due varianti vanno lanciate una dopo l'altra.

Le schermate e le GIF di questa pagina vengono da lì, quindi i dati sono finti; solo il banner in testa è un'illustrazione.

### Se qualcosa non va

```bash
journalctl --user -b -g herdr-hud             # log della sessione corrente
gnome-extensions info herdr-hud@caprowsky.github.io     # stato dell'estensione
```

### Documenti

| Documento | Italiano | English |
|:--|:-:|:-:|
| Presentazione e guida | README.md | [README.en.md](README.en.md) |
| Specifiche: requisiti, aspetto, indicatori e vincoli | [SPECIFICHE.md](docs/SPECIFICHE.md) | [SPECIFICHE.en.md](docs/SPECIFICHE.en.md) |
| Piano di sviluppo: fasi, rischi e scelte fatte | [PIANO.md](docs/PIANO.md) | [PIANO.en.md](docs/PIANO.en.md) |

Le due lingue vanno aggiornate insieme. Se differiscono, vale la versione italiana.

## Licenza

Distribuito con licenza [MIT](LICENSE).
