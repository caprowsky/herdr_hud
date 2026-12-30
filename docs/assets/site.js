// Replica dimostrativa della barra, pausa delle GIF e copia dei comandi.
const hud = document.querySelector('.hud');
const part = name => hud.querySelector(`[data-part="${name}"]`);
const DRAG_THRESHOLD = 8;

// Gli stessi testi di extension/strings.js, più il racconto della simulazione.
const {labels: LABELS, story: STORY} = {
    en: {
        labels: {
            offline: 'data not available',
            agents: ['agent', 'agents'],
            working: ['working', 'working'],
            blocked: ['waiting', 'waiting'],
            subagents: ['subagent', 'subagents'],
            done: ['finished', 'finished'],
            idle: ['idle', 'idle'],
            spaces: ['space', 'spaces'],
        },
        story: {
            start: 'Two agents are working. The green line shows the pace of Claude Code’s tokens.',
            more: 'You give work to two more agents, and the tokens speed up.',
            subagents: 'One agent splits its task among three subagents.',
            blocked: 'An agent needs your permission: the count turns amber and the wait starts.',
            blockedMore: 'A second agent stops too. The bar shows the longest wait.',
            answered: 'You answer, and everyone goes back to work.',
            done: 'Two agents have finished. You haven’t looked at their work yet.',
            idle: 'You looked, so they are idle. “Idle” and “Spaces” are off until you turn them on.',
            offline: 'Herdr stops responding: the bar says so and shows no old numbers.',
        },
    },
    it: {
        labels: {
            offline: 'dati non disponibili',
            agents: ['agente', 'agenti'],
            working: ['al lavoro', 'al lavoro'],
            blocked: ['per te', 'per te'],
            subagents: ['subagente', 'subagenti'],
            done: ['finito', 'finiti'],
            idle: ['in pausa', 'in pausa'],
            spaces: ['spazio', 'spazi'],
        },
        story: {
            start: 'Due agenti lavorano. La linea verde mostra il ritmo dei token di Claude Code.',
            more: 'Affidi un lavoro ad altri due agenti, e i token accelerano.',
            subagents: 'Un agente divide il suo compito tra tre subagenti.',
            blocked: 'Un agente ti chiede un’autorizzazione: il conteggio diventa ambra e parte l’attesa.',
            blockedMore: 'Si ferma anche un secondo agente. La barra mostra l’attesa più lunga.',
            answered: 'Rispondi, e tornano tutti al lavoro.',
            done: 'Due agenti hanno finito. Non hai ancora guardato il loro lavoro.',
            idle: 'Li hai guardati: ora sono in pausa. «In pausa» e «Spazi» sono nascosti finché non li attivi.',
            offline: 'Herdr non risponde: la barra lo dice e non mostra numeri vecchi.',
        },
    },
}[document.documentElement.lang];

// --- simulazione: un passo vale mezzo minuto, cioè una colonna della linea dei token

const STEP_MS = 750;
const COLUMNS = 8;
const SYMBOLS = {agents: '', working: '●', blocked: '▲', subagents: '⑂', done: '✓', idle: '‖', spaces: ''};
// Se lo spazio non basta si tolgono le voci in quest'ordine.
const EXPENDABLE = ['spaces', 'title', 'idle', 'agents', 'subagents', 'spark', 'done', 'tokens'];

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const none = {agents: 0, working: 0, blocked: 0, subagents: 0, done: 0, idle: 0, spaces: 0};

/** Ogni scena dura `steps` passi; `focus` è la voce che deve restare visibile anche sul telefono. */
const SCENES = [
    {story: 'start', steps: 6, focus: 'tokens', counts: {agents: 2, working: 2}},
    {story: 'more', steps: 6, focus: 'tokens', counts: {agents: 4, working: 4}},
    {story: 'subagents', steps: 2, focus: 'subagents', counts: {agents: 4, working: 4, subagents: 1}},
    {story: 'subagents', steps: 6, focus: 'subagents', counts: {agents: 4, working: 4, subagents: 3}},
    {story: 'blocked', steps: 7, focus: 'blocked', counts: {agents: 4, working: 3, blocked: 1, subagents: 2}},
    {story: 'blockedMore', steps: 7, focus: 'blocked', counts: {agents: 4, working: 2, blocked: 2, subagents: 1}},
    {story: 'answered', steps: 6, focus: 'working', counts: {agents: 4, working: 4}},
    {story: 'done', steps: 2, focus: 'done', counts: {agents: 4, working: 3, done: 1}},
    {story: 'done', steps: 6, focus: 'done', counts: {agents: 4, working: 2, done: 2}},
    {story: 'idle', steps: 9, focus: 'idle', counts: {agents: 4, working: 2, idle: 2, spaces: 2}},
    {story: 'offline', steps: 5, offline: true, counts: {agents: 4, working: 2}},
];

const FIXED = {
    working: {focus: 'tokens', counts: {agents: 4, working: 4}},
    blocked: {focus: 'blocked', counts: {agents: 4, working: 2, blocked: 1, done: 1}},
    done: {focus: 'done', counts: {agents: 4, done: 4}},
    offline: {offline: true, counts: {agents: 4, working: 2}},
};

const pace = ({working, subagents}) => (working * 11 + subagents * 6) * (0.7 + Math.random() * 0.6);

/** Dopo un passo: l'attesa cresce finché qualcuno è fermo e la linea scorre di una colonna. */
function advance(sim, scene) {
    const counts = {...none, ...scene.counts};
    return {
        waited: counts.blocked ? sim.waited + 1 : 0,
        columns: [...sim.columns.slice(1), pace(counts)],
    };
}

function setPart(name, text) {
    part(name).textContent = text;
    part(name).hidden = !text;
}

function render(sim, scene) {
    const counts = {...none, ...scene.counts};
    const online = !scene.offline;
    const minutes = Math.floor(sim.waited / 2);
    part('title').hidden = false;
    setPart('offline', online ? '' : LABELS.offline);
    Object.entries(SYMBOLS).forEach(([key, symbol]) => {
        const count = counts[key];
        const text = `${symbol} ${count} ${LABELS[key][count === 1 ? 0 : 1]}`.trim();
        const wait = key === 'blocked' && minutes ? ` · ${minutes}m` : '';
        setPart(key, online && count ? text + wait : '');
    });
    // Come nell'estensione: media dell'ultimo minuto, e colonne in proporzione alla più alta.
    const rate = Math.round((sim.columns.at(-1) + sim.columns.at(-2)) / 2);
    const highest = Math.max(...sim.columns);
    part('tokens').hidden = !online || highest === 0;
    part('spark').hidden = false;
    part('rate').textContent = `⚡ ${rate} tok/s`;
    [...part('spark').children].forEach((column, i) => {
        const level = sim.columns[i] > 0 ? Math.max(1, Math.round(sim.columns[i] / highest * 7)) : 0;
        column.style.height = `${2 + level * 2}px`;
    });
    fit(scene.focus);
    keepInside();
}

/** Toglie le voci meno importanti finché la barra entra nello schermo. */
function fit(focus) {
    for (const name of EXPENDABLE.filter(candidate => candidate !== focus)) {
        if (hud.scrollWidth <= hud.clientWidth)
            return;
        part(name).hidden = true;
    }
}

let timer = 0;

/** Avvia la simulazione di `mode`: 'live' percorre tutte le scene, gli altri restano fermi su una. */
function run(mode, tell) {
    clearInterval(timer);
    const scenes = mode === 'live' ? SCENES : [{steps: Infinity, ...FIXED[mode]}];
    let index = 0;
    let step = 0;
    let sim = {waited: 0, columns: Array(COLUMNS).fill(0)};
    // Si parte con la linea già piena, tranne quando nessuno lavora: allora i token si esauriscono.
    const before = mode === 'done' ? FIXED.working : scenes[0];
    for (let i = 0; i < COLUMNS; i++)
        sim = {...advance(sim, before), waited: 0};
    // Chi preferisce meno movimento vede un fermo immagine, con l'attesa già a quattro minuti.
    if (calm)
        sim = {...sim, waited: scenes[0].counts.blocked ? 8 : 0};
    const paint = () => {
        render(sim, scenes[index]);
        if (scenes[index].story)
            tell(STORY[scenes[index].story]);
    };
    paint();
    if (calm)
        return;
    timer = setInterval(() => {
        if (document.hidden)
            return;
        step += 1;
        if (step >= scenes[index].steps) {
            step = 0;
            index = (index + 1) % scenes.length;
        }
        sim = advance(sim, scenes[index]);
        paint();
    }, STEP_MS);
}

// --- trascinamento: come nell'estensione, sotto gli 8 px resta un clic

let press = null;
let dragged = false;

function moveTo(x) {
    const free = document.documentElement.clientWidth - hud.offsetWidth;
    hud.classList.add('placed');
    hud.style.left = `${Math.min(Math.max(x, 0), Math.max(free, 0))}px`;
}

function keepInside() {
    if (hud.classList.contains('placed'))
        moveTo(hud.offsetLeft);
}

hud.addEventListener('pointerdown', event => {
    if (event.button !== 0)
        return;
    press = {x: event.clientX, offset: event.clientX - hud.getBoundingClientRect().left};
    dragged = false;
    hud.setPointerCapture(event.pointerId);
});
hud.addEventListener('pointermove', event => {
    if (!press)
        return;
    dragged ||= Math.abs(event.clientX - press.x) > DRAG_THRESHOLD;
    if (dragged)
        moveTo(event.clientX - press.offset);
});
const release = () => {
    press = null;
};
hud.addEventListener('pointerup', release);
hud.addEventListener('pointercancel', release);
hud.addEventListener('click', event => {
    if (dragged && event.detail > 0) {
        dragged = false;
        return;
    }
    document.querySelector('#open').scrollIntoView();
});
window.addEventListener('resize', keepInside);

// --- scelta della simulazione

const options = [...document.querySelectorAll('.try input')];
const note = document.querySelector('.try p');
const tell = text => {
    if (note.textContent !== text)
        note.textContent = text;
};

function choose(option) {
    // Il racconto cambia da solo ogni pochi secondi: ai lettori di schermo si annunciano solo le scelte.
    note.setAttribute('aria-live', option.value === 'live' ? 'off' : 'polite');
    if (option.dataset.note)
        tell(option.dataset.note);
    run(option.value, tell);
}

part('spark').replaceChildren(...Array.from({length: COLUMNS}, () => document.createElement('i')));
options.forEach(option => option.addEventListener('change', () => choose(option)));
if (calm)
    options.find(option => option.value === 'blocked').checked = true;
choose(options.find(option => option.checked));

// --- GIF: ferme se si preferisce meno movimento, e sempre fermabili

document.querySelectorAll('figure[data-clip]').forEach(figure => {
    const image = figure.querySelector('img');
    const button = document.createElement('button');
    const {play, pause} = document.body.dataset;
    let playing = !calm;
    const update = () => {
        figure.querySelector('source')?.remove();
        image.src = image.src.replace(/\.(gif|png)$/, playing ? '.gif' : '.png');
        button.textContent = playing ? pause : play;
    };
    button.type = 'button';
    button.textContent = playing ? pause : play;
    button.addEventListener('click', () => {
        playing = !playing;
        update();
    });
    figure.append(button);
});

// --- copia dei comandi

document.querySelectorAll('.code').forEach(block => {
    const button = document.createElement('button');
    const {copy, copied, copyFailed} = document.body.dataset;
    button.type = 'button';
    button.textContent = copy;
    button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(block.querySelector('pre').textContent.trim());
            button.textContent = copied;
        } catch {
            button.textContent = copyFailed;
        }
        setTimeout(() => {
            button.textContent = copy;
        }, 2000);
    });
    block.append(button);
});
