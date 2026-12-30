// Replica dimostrativa della barra, pausa delle GIF e copia dei comandi.
const hud = document.querySelector('.hud');
const part = name => hud.querySelector(`[data-part="${name}"]`);
const DRAG_THRESHOLD = 8;

// Gli stessi testi di extension/strings.js.
const LABELS = {
    en: {offline: 'data not available', agents: '4 agents', working: 'working', blocked: 'waiting', done: ['finished', 'finished']},
    it: {offline: 'dati non disponibili', agents: '4 agenti', working: 'al lavoro', blocked: 'per te', done: ['finito', 'finiti']},
}[document.documentElement.lang];

const STATES = {
    working: {working: 4, blocked: 0, done: 0, rate: 47, spark: [3, 5, 4, 8, 7, 10, 13, 16]},
    blocked: {working: 2, blocked: 1, done: 1, rate: 31, spark: [5, 4, 8, 7, 10, 13, 16, 10]},
    done: {working: 0, blocked: 0, done: 4, rate: 6, spark: [8, 7, 10, 13, 16, 10, 6, 2]},
    offline: null,
};

let waitTimer = 0;

function setText(name, text) {
    part(name).textContent = text;
    part(name).hidden = !text;
}

function render(name) {
    clearInterval(waitTimer);
    const state = STATES[name];
    setText('offline', state ? '' : LABELS.offline);
    setText('agents', state ? LABELS.agents : '');
    setText('working', state?.working ? `● ${state.working} ${LABELS.working}` : '');
    setText('blocked', state?.blocked ? `▲ ${state.blocked} ${LABELS.blocked}` : '');
    setText('done', state?.done ? `✓ ${state.done} ${LABELS.done[state.done === 1 ? 0 : 1]}` : '');
    part('tokens').hidden = !state;
    if (state) {
        part('rate').textContent = `⚡ ${state.rate} tok/s`;
        part('spark').replaceChildren(...state.spark.map(height => {
            const column = document.createElement('i');
            column.style.height = `${height}px`;
            return column;
        }));
    }
    if (state?.blocked) {
        // Nella demo un minuto dura un secondo e mezzo.
        let minutes = 0;
        waitTimer = setInterval(() => {
            minutes += 1;
            setText('blocked', `▲ 1 ${LABELS.blocked} · ${minutes}m`);
            if (minutes === 4)
                clearInterval(waitTimer);
        }, 1500);
    }
    keepInside();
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

// --- stati da provare

const options = document.querySelectorAll('.try input');
const note = document.querySelector('.try p');
options.forEach(option => option.addEventListener('change', () => {
    render(option.value);
    note.textContent = option.dataset.note;
}));
const chosen = [...options].find(option => option.checked);
render(chosen.value);
note.textContent = chosen.dataset.note;

// --- GIF: ferme se si preferisce meno movimento, e sempre fermabili

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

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
