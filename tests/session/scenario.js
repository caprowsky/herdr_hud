// Scenario della sessione di prova: verifica R1-R9 e il ciclo di attivazione.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {FakeHerdr} from '../fakeHerdr.js';
import {equal, run, sleep, test as register} from '../harness.js';

// Ogni gruppo gira in una sessione propria, così run.sh può eseguirli insieme.
const GROUP = GLib.getenv('GROUP');
let current = '';
const group = name => {
    current = name;
};
const test = (name, fn) => {
    if (current === GROUP)
        register(name, fn);
};

const ROOT = GLib.getenv('ROOT');
const UUID = 'herdr-hud@caprowsky.github.io';
const HUD = `Main.extensionManager.lookup('${UUID}').stateObj._hud`;
const SETTINGS = `${HUD}._settings`;

// Testi attesi nella lingua del sistema.
const LANG = GLib.getenv('SESSION_LANG');
const TEXTS = {
    en: {
        counts: ['4 agents', '● 1 working', '▲ 2 waiting', '✓ 1 finished'],
        full: ['4 agents', '● 1 working', '▲ 2 waiting · 4m', '⑂ 1 subagent', '✓ 1 finished', '⚡ 10 tok/s ▁▁▁▁▁▁▁█'],
        spaces: ['4 agents', '1 space'],
        one: ['1 agent'],
        unavailable: ['data not available'],
    },
    it: {
        counts: ['4 agenti', '● 1 al lavoro', '▲ 2 per te', '✓ 1 finito'],
        full: ['4 agenti', '● 1 al lavoro', '▲ 2 per te · 4m', '⑂ 1 subagente', '✓ 1 finito', '⚡ 10 tok/s ▁▁▁▁▁▁▁█'],
        spaces: ['4 agenti', '1 spazio'],
        one: ['1 agente'],
        unavailable: ['dati non disponibili'],
    },
};
const TEXT = TEXTS[LANG];

const reply = (...statuses) => `${JSON.stringify({spaces: [{tabs: [{
    terminals: statuses.map(status => ({terminal: 't', app: status && 'claude-code', status}))}]}]})}\n`;
const herdr = new FakeHerdr(reply('working', 'blocked', 'blocked', 'done', null), GLib.getenv('HERDR_APP_HOME'));

// Transcript finti: 600 token appena prodotti e un subagente ancora al lavoro.
const project = `${GLib.get_home_dir()}/.claude/projects/prova`;
const entry = (id, tokens, stopReason) => `${JSON.stringify({type: 'assistant', timestamp: new Date().toISOString(),
    message: {id, stop_reason: stopReason, usage: {output_tokens: tokens}}})}\n`;
GLib.mkdir_with_parents(`${project}/s1/subagents`, 0o700);

function writeTranscripts() {
    GLib.file_set_contents(`${project}/s1.jsonl`, entry('m1', 540, 'end_turn'));
    GLib.file_set_contents(`${project}/s1/subagents/agent-a.jsonl`, entry('m2', 60, 'tool_use'));
}

function shell(code) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval',
            new GLib.Variant('(s)', [code]), null, Gio.DBusCallFlags.NONE, 10000, null, (bus, result) => {
                try {
                    const [ok, value] = bus.call_finish(result).deepUnpack();
                    if (!ok)
                        throw new Error(`Eval: ${value || 'non permesso'} in ${code}`);
                    resolve(value === '' ? undefined : JSON.parse(value));
                } catch (error) {
                    reject(error);
                }
            });
    });
}

async function until(code, expected, ms = 3000) {
    const deadline = Date.now() + ms;
    let value;
    do {
        value = await shell(code);
        if (JSON.stringify(value) === JSON.stringify(expected))
            return;
        await sleep(50);
    } while (Date.now() < deadline);
    throw new Error(`${code}: atteso ${JSON.stringify(expected)}, ottenuto ${JSON.stringify(value)}`);
}

const win = wmClass => `global.display.list_all_windows().find(w => w.get_wm_class() === '${wmClass}')`;
const visible = (expected, ms) => until(`${HUD}._bar.visible`, expected, ms);
const focus = wmClass => shell(`Main.activateWindow(${win(wmClass)})`);
const focused = (wmClass, ms) => until('global.display.focus_window?.get_wm_class() ?? null', wmClass, ms);
const OPEN_MS = 15000;    // l'avvio di una finestra GTK dipende dal carico della macchina
const texts = () => shell(`${HUD}._bar.get_children().map(l => l.text)`);
const bar = () => shell(`(b => ({x: b.x, y: b.y, width: b.width, height: b.height}))(${HUD}._bar)`);
const area = i => shell(`(a => ({x: a.x, y: a.y, width: a.width, height: a.height}))(Main.layoutManager.getWorkAreaForMonitor(${i}))`);
const settle = () => sleep(400);

function open(wmClass, color) {
    return Gio.Subprocess.new(['gjs', '-m', `${ROOT}/tests/session/window.js`, wmClass, color], Gio.SubprocessFlags.NONE);
}

let pointerReady = false;

async function pointer(...steps) {
    if (!pointerReady) {
        pointerReady = true;
        // Il puntatore parte dall'angolo (0, 0), dove una barriera può trattenere la prima mossa.
        await pointer(['move', 600, 600], ['move', 610, 610]);
    }
    await shell(`global._pointer ??= global.stage.context.get_backend().get_default_seat()
        .create_virtual_device(imports.gi.Clutter.InputDeviceType.POINTER_DEVICE); 1`);
    for (const [action, ...args] of steps) {
        await shell(action === 'move'
            ? `global._pointer.notify_absolute_motion(global.get_current_time() * 1000, ${args[0]}, ${args[1]})`
            : `global._pointer.notify_button(global.get_current_time() * 1000, 1, ${action === 'down' ? 1 : 0})`);
        await sleep(40);
    }
}

async function shot(name) {
    const file = `${GLib.getenv('SHOTS')}/${name}.png`;
    await shell(`{ const {Gio, Shell} = imports.gi;
        const out = Gio.File.new_for_path('${file}').replace(null, false, Gio.FileCreateFlags.NONE, null);
        global._shot = {done: false, grabber: new Shell.Screenshot()};
        global._shot.grabber.screenshot(false, out, () => { out.close(null); global._shot.done = true; }); } 1`);
    await until('global._shot.done', true);
}

async function isCentered() {
    const [rect, free] = [await bar(), await area(0)];
    equal(Math.abs(rect.x + rect.width / 2 - free.x - free.width / 2) <= 1, true, `centro: ${JSON.stringify(rect)}`);
}

async function openBoth() {
    open('editor', '#f4f1e8');
    await focused('editor', OPEN_MS);
    open('herdr-app', '#20304a');
    await focused('herdr-app', OPEN_MS);
    await focus('editor');
    await visible(true);
}

for (let i = 0; ; i++) {
    try {
        await until(`!!${HUD}`, true);
        break;
    } catch (error) {
        if (i === 100)
            throw error;
        await sleep(200);
    }
}
await shell('Main.overview.hide()');
// La notifica di "unsafe mode" coprirebbe la barra.
await shell('Main.messageTray.getSources().forEach(source => source.destroy())');
await sleep(1000);

group('base');

test('R1: senza Herdr la barra non c\'è e il socket non viene letto', async () => {
    open('editor', '#f4f1e8');
    await focused('editor', OPEN_MS);
    await visible(false);
    equal(herdr.connections, 0);
});

test('R1, R8: compare entro 2 secondi, ma non mentre Herdr è attiva', async () => {
    open('herdr-app', '#20304a');
    await focused('herdr-app', OPEN_MS);
    await settle();
    await visible(false);
    await focus('editor');
    await visible(true, 2000);
    await isCentered();                    // giusta da subito, non dalla lettura successiva
    await focus('herdr-app');
    await visible(false);
    await focus('editor');
    await visible(true);
});

test('R6: indicatori', async () => {
    equal(await texts(), ['Herdr', ...TEXT.counts]);
    writeTranscripts();
    await shell(`${HUD}._waits._since.forEach((_, id, map) => map.set(id, Date.now() - 250000)); 1`);
    await until(`${HUD}._bar.get_children().map(l => l.text)`, ['Herdr', ...TEXT.full], 9000);
    await isCentered();
});

test('R2, R3: 26 px sotto il pannello, senza ridurre la finestra massimizzata', async () => {
    await shell(`${win('editor')}.maximize()`);
    await settle();
    const [rect, free] = [await bar(), await area(0)];
    equal(rect.height, 26);
    equal(rect.y, free.y);
    equal(free.y > 0, true, 'pannello in alto');
    await isCentered();
    equal(await shell(`(r => [r.y, r.height])(${win('editor')}.get_frame_rect())`), [free.y, free.height]);
    await shot('bar-idle');
});

test('R4: opacità 55%, 90% al passaggio del mouse', async () => {
    const color = `${HUD}._bar.get_theme_node().get_background_color().alpha`;
    await until(`Math.round(${color} / 2.55)`, 55);
    const {x, y} = await bar();
    await pointer(['move', x + 30, y + 13]);
    await until(`Math.round(${color} / 2.55)`, 90);
    await shot('bar-hover');
    await pointer(['move', 600, 700]);
    await until(`Math.round(${color} / 2.55)`, 55);
});

group('clic');

test('apertura delle finestre', openBoth);

async function click() {
    const {x, y} = await bar();
    await pointer(['move', x + 20, y + 13], ['down'], ['up']);
}

test('R7: il clic apre Herdr coperta, minimizzata e in un altro spazio di lavoro', async () => {
    await click();
    await focused('herdr-app');
    await visible(false);

    await shell(`${win('herdr-app')}.minimize()`);
    await focused('editor');
    await visible(true);
    await click();
    await focused('herdr-app');
    equal(await shell(`${win('herdr-app')}.minimized`), false);

    await shell(`${win('herdr-app')}.change_workspace_by_index(1, true)`);
    await shell('global.workspace_manager.get_workspace_by_index(0).activate(global.get_current_time())');
    await focus('editor');
    await visible(true);
    await click();
    await focused('herdr-app');
    equal(await shell('global.workspace_manager.get_active_workspace_index()'), 1);
    await shell(`${win('herdr-app')}.change_workspace_by_index(0, true)`);
    await focus('editor');
    await visible(true);
});

test('R9: schermo intero solo sul monitor della barra', async () => {
    await shell(`${win('editor')}.make_fullscreen()`);
    await visible(false);
    await shell(`${win('editor')}.unmake_fullscreen()`);
    await visible(true);
    await shell(`${win('editor')}.unmaximize()`);
    await shell(`${win('editor')}.move_to_monitor(1)`);
    await settle();
    await shell(`${win('editor')}.make_fullscreen()`);
    await until('global.display.get_monitor_in_fullscreen(1)', true);
    await visible(true);
    await shell(`${win('editor')}.unmake_fullscreen()`);
    await shell(`${win('editor')}.move_to_monitor(0)`);
    await settle();
});

test('R8: un menu del pannello aperto sopra Herdr non fa comparire la barra', async () => {
    await focus('herdr-app');
    await visible(false);
    await shell('Main.panel.statusArea.dateMenu.menu.open()');
    await settle();
    await visible(false);
    await shell('Main.panel.statusArea.dateMenu.menu.close()');
    await focus('editor');
    await visible(true);
});

test('le notifiche restano sopra la barra', async () => {
    equal(await shell(`(c => c.indexOf(${HUD}._bar) > c.indexOf(global.window_group) &&
        c.indexOf(${HUD}._bar) < c.indexOf(Main.messageTray))(Main.layoutManager.uiGroup.get_children())`), true);
});

test('panoramica attività: nascosta', async () => {
    await shell('Main.overview.show()');
    await visible(false);
    await sleep(600);
    await shell('Main.overview.hide()');
    await focus('editor');
    await visible(true);
});

group('posizione');

test('apertura delle finestre', openBoth);

test('R5: trascinamento in orizzontale, limitato al bordo', async () => {
    const before = await bar();
    const y = before.y + 13;
    await pointer(['move', before.x + 20, y], ['down'], ['move', before.x + 25, y], ['up']);
    await focused('herdr-app');            // sotto 8 px resta un clic
    equal((await bar()).x, before.x);
    await focus('editor');
    await visible(true);

    await pointer(['move', before.x + 20, y], ['down'], ['move', before.x - 100, y], ['move', before.x - 280, y], ['up']);
    await settle();
    equal((await bar()).x, before.x - 300);
    await focused('editor');               // il trascinamento non apre Herdr

    const moved = await bar();
    await pointer(['move', moved.x + 20, y], ['down'], ['move', 300, y], ['move', 0, y], ['up']);
    await settle();
    equal((await bar()).x, 0);
});

test('R5: trascinamento sull\'altro monitor, posizione conservata dopo il riavvio dell\'estensione', async () => {
    const start = await bar();
    const free = await area(1);
    await pointer(['move', start.x + 20, start.y + 13], ['down'], ['move', 900, 40], ['move', free.x + 520, free.y + 60], ['up']);
    await settle();
    const there = await bar();
    equal([there.x, there.y], [free.x + 500, free.y]);
    equal(await shell(`${SETTINGS}.get_string('monitor') !== ''`), true);
    await shot('second-monitor');
    await shell(`Main.extensionManager.disableExtension('${UUID}')`);
    await sleep(300);
    await shell(`Main.extensionManager.enableExtension('${UUID}')`);
    await until(`!!${HUD}`, true);
    await visible(true);
    await settle();
    equal(await bar(), there);
});

test('R5: trascinamento interrotto, torna alla posizione salvata', async () => {
    const start = await bar();
    await pointer(['move', start.x + 20, start.y + 13], ['down'], ['move', start.x + 200, start.y + 13]);
    equal((await bar()).x, start.x + 180);
    await focus('herdr-app');
    await visible(false);
    await pointer(['up']);
    await focus('editor');
    await visible(true);
    equal(await bar(), start);
});

test('R5: monitor salvato scollegato, ripiega sul principale', async () => {
    const saved = await shell(`${SETTINGS}.get_string('monitor')`);
    await shell(`${SETTINGS}.set_string('monitor', 'ASSENTE-9')`);
    await settle();
    equal((await bar()).y, (await area(0)).y);
    equal((await bar()).x < 1920, true);
    await shell(`${SETTINGS}.set_string('monitor', '${saved}')`);
    await shell(`${SETTINGS}.reset('monitor'); ${SETTINGS}.reset('position')`);
    await settle();
});

group('dati');

test('apertura delle finestre', openBoth);

test('preferenze: larghezza, opacità, indicatori', async () => {
    await shell(`${SETTINGS}.set_boolean('full-width', true); ${SETTINGS}.set_int('opacity', 80);
        ${SETTINGS}.set_strv('indicators', ['agents', 'spaces'])`);
    await settle();
    equal((await bar()).width, (await area(0)).width);
    equal(await texts(), ['Herdr', ...TEXT.spaces]);
    await shot('full-width');
    await shell(`['full-width', 'opacity', 'indicators'].forEach(k => ${SETTINGS}.reset(k))`);
    await settle();
    equal((await bar()).width < 600, true);
});

test('lingua: la scelta nelle preferenze vale subito e prevale sul sistema', async () => {
    for (const language of ['it', 'en']) {
        await shell(`${SETTINGS}.set_string('language', '${language}')`);
        equal(await texts(), ['Herdr', ...TEXTS[language].counts]);
        await isCentered();
    }
    await shell(`${SETTINGS}.reset('language')`);
    equal(await texts(), ['Herdr', ...TEXT.counts]);
});

test('la finestra delle preferenze si apre', async () => {
    await shell(`Main.extensionManager.openExtensionPrefs('${UUID}', '', {})`);
    await until(`global.display.list_all_windows().some(w => w.get_title() === 'Herdr HUD')`, true, OPEN_MS);
    await sleep(1500);                     // l'animazione di apertura
    await shot('preferences');
    // Con la finestra aperta, il cambio di lingua la ricostruisce.
    await shell(`${SETTINGS}.set_string('language', '${LANG === 'en' ? 'it' : 'en'}')`);
    await settle();
    await shot('preferences-switched');
    await shell(`${SETTINGS}.reset('language')`);
    await settle();
    await shell(`global.display.list_all_windows().find(w => w.get_title() === 'Herdr HUD').delete(global.get_current_time())`);
    await focus('editor');
    await visible(true);
});

test('dati aggiornati, poi non disponibili, poi di nuovo buoni', async () => {
    const good = herdr.reply;
    herdr.reply = reply('idle');
    await until(`${HUD}._bar.get_children().map(l => l.text)`, ['Herdr', ...TEXT.one]);
    herdr.reply = 'rotto\n';
    await until(`${HUD}._bar.get_children().map(l => l.text)`, ['Herdr', ...TEXT.unavailable]);
    await shot('no-data');
    herdr.reply = null;
    await sleep(2500);
    equal(await texts(), ['Herdr', ...TEXT.unavailable]);
    herdr.reply = good;
    await until(`${HUD}._bar.get_children().length`, 5, 5000);
});

test('R1: chiusa Herdr, la barra sparisce entro 2 secondi e la lettura si ferma', async () => {
    await shell(`${win('herdr-app')}.delete(global.get_current_time())`);
    await visible(false, 2000);
    await settle();
    const count = herdr.connections;
    await sleep(2500);
    equal(herdr.connections, count);
});

test('dieci cicli di attivazione e disattivazione senza residui', async () => {
    // Si confrontano i nomi: anche la Shell aggiunge elementi propri mentre il test gira.
    const names = 'Main.layoutManager.uiGroup.get_children().map(c => c.toString().replace(/0x[0-9a-f]+/g, ""))';
    const bars = `${names}.filter(name => name.includes('HerdrHudBar')).length`;
    const tracked = 'Main.layoutManager._trackedActors.filter(({actor}) => actor.toString().includes("HerdrHudBar")).length';
    const before = await shell(names);
    for (let i = 0; i < 10; i++) {
        await shell(`Main.extensionManager.disableExtension('${UUID}')`);
        await sleep(100);
        equal([await shell(bars), await shell(tracked)], [0, 0], `ciclo ${i}, spenta`);
        await shell(`Main.extensionManager.enableExtension('${UUID}')`);
        await sleep(100);
        equal([await shell(bars), await shell(tracked)], [1, 1], `ciclo ${i}, accesa`);
    }
    const added = (await shell(names)).filter(name => !before.includes(name));
    print(`      elementi nuovi non del HUD: ${JSON.stringify(added)}`);
    equal(await shell(`Main.extensionManager.lookup('${UUID}').state`), 1);
});

await run();
