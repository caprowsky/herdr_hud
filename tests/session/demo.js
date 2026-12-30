// Registra i fotogrammi delle GIF del sito guidando l'estensione vera con dati d'esempio. Vedi media.sh.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {FakeHerdr} from '../fakeHerdr.js';
import {sleep} from '../harness.js';

const ROOT = GLib.getenv('ROOT');
const SHOTS = GLib.getenv('SHOTS');
const HUD = "Main.extensionManager.lookup('herdr-hud@caprowsky.github.io').stateObj._hud";
const SETTINGS = `${HUD}._settings`;
const BAR = `${HUD}._bar`;
const OPEN_MS = 15000;

const reply = (...statuses) => `${JSON.stringify({spaces: [{tabs: [{
    terminals: statuses.map((status, i) => ({terminal: `t${i}`, app: 'claude-code', status}))}]}]})}\n`;
const herdr = new FakeHerdr(reply('working', 'working', 'working', 'working'), GLib.getenv('HERDR_APP_HOME'));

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

async function until(code, expected, ms = 4000) {
    const deadline = Date.now() + ms;
    while (JSON.stringify(await shell(code)) !== JSON.stringify(expected)) {
        if (Date.now() > deadline)
            throw new Error(`${code}: atteso ${JSON.stringify(expected)}`);
        await sleep(40);
    }
}

const win = wmClass => `global.display.list_all_windows().find(w => w.get_wm_class() === '${wmClass}')`;
const focus = async wmClass => {
    await shell(`Main.activateWindow(${win(wmClass)})`);
    await until('global.display.focus_window?.get_wm_class() ?? null', wmClass);
};
const visible = expected => until(`${BAR}.visible`, expected);
const barRect = () => shell(`(b => ({x: b.x, y: b.y, width: b.width}))(${BAR})`);

async function open(wmClass, kind) {
    Gio.Subprocess.new(['gjs', '-m', `${ROOT}/tests/session/demoWindow.js`, wmClass, kind], Gio.SubprocessFlags.NONE);
    await until('global.display.focus_window?.get_wm_class() ?? null', wmClass, OPEN_MS);
}

// --- fotogrammi

let clip = null;

async function startClip(name) {
    clip = {name, frames: []};
    GLib.mkdir_with_parents(`${SHOTS}/${name}`, 0o755);
}

/** Salva un fotogramma che resta a schermo per `ms`. */
async function frame(ms) {
    const file = `${String(clip.frames.length).padStart(3, '0')}.png`;
    await shell(`{ const {Gio, Shell} = imports.gi;
        const out = Gio.File.new_for_path('${SHOTS}/${clip.name}/${file}').replace(null, false, Gio.FileCreateFlags.NONE, null);
        global._shot = {done: false, grabber: new Shell.Screenshot()};
        global._shot.grabber.screenshot(true, out, () => { out.close(null); global._shot.done = true; }); } 1`);
    await until('global._shot.done', true);
    clip.frames.push(`file '${file}'\nduration ${ms / 1000}`);
}

function endClip() {
    // Il demuxer concat ignora la durata dell'ultimo file se non è ripetuto.
    const last = clip.frames.at(-1).split('\n')[0];
    GLib.file_set_contents(`${SHOTS}/${clip.name}/frames.txt`, `${clip.frames.join('\n')}\n${last}\n`);
    print(`${clip.name}: ${clip.frames.length} fotogrammi`);
}

// --- puntatore

let at = [640, 420];

async function pointer(action, x, y) {
    await shell(`global._pointer ??= global.stage.context.get_backend().get_default_seat()
        .create_virtual_device(imports.gi.Clutter.InputDeviceType.POINTER_DEVICE); 1`);
    await shell(action === 'move'
        ? `global._pointer.notify_absolute_motion(global.get_current_time() * 1000, ${x}, ${y})`
        : `global._pointer.notify_button(global.get_current_time() * 1000, 1, ${action === 'down' ? 1 : 0})`);
    await sleep(30);
}

/** Muove il puntatore con partenza e arrivo morbidi, un fotogramma a passo. */
async function glide(x, y, steps = 12, ms = 45) {
    const [fromX, fromY] = at;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const eased = t * t * (3 - 2 * t);
        await pointer('move', Math.round(fromX + (x - fromX) * eased), Math.round(fromY + (y - fromY) * eased));
        await frame(ms);
    }
    at = [x, y];
}

const park = async (x, y) => {
    await pointer('move', x, y);
    at = [x, y];
};

// --- dati

const project = `${GLib.get_home_dir()}/.claude/projects/demo`;
GLib.mkdir_with_parents(`${project}/s1/subagents`, 0o700);

/** `minutes` sono i token di ogni mezzo minuto, dal più vecchio al più recente. */
function writeTokens(buckets, subagent) {
    const now = Date.now();
    const line = (id, age, tokens, stop) => JSON.stringify({type: 'assistant', timestamp: new Date(now - age).toISOString(),
        message: {id, stop_reason: stop, usage: {output_tokens: tokens}}});
    const lines = buckets.map((tokens, i) => line(`${now}-${i}`, (buckets.length - 1 - i) * 30000 + 2000, tokens, 'end_turn'));
    GLib.file_set_contents(`${project}/s1.jsonl`, `${lines.join('\n')}\n`);
    GLib.file_set_contents(`${project}/s1/subagents/agent-a.jsonl`,
        `${line('sub', 2000, 1, subagent ? 'tool_use' : 'end_turn')}\n`);
}

/** Aggiorna subito, senza aspettare i 2 e i 5 secondi delle letture. */
async function show(statuses, {waitMinutes = 0, buckets = null, subagent = false} = {}) {
    herdr.reply = reply(...statuses);
    if (buckets) {
        writeTokens(buckets, subagent);
        await shell(`${HUD}._transcripts._reset(); ${HUD}._transcripts._poll(); 1`);
        await sleep(250);
    }
    await shell(`${HUD}._poller._poll(); 1`);
    await sleep(150);
    if (waitMinutes) {
        await shell(`${HUD}._waits._since.forEach((_, id, map) => map.set(id, Date.now() - ${waitMinutes * 60000 + 5000})); 1`);
        await shell(`${HUD}._poller._poll(); 1`);
        await sleep(150);
    }
}

const BUSY = [300, 500, 420, 760, 640, 900, 1300, 1500];
const BLOCKED = ['working', 'blocked', 'working', 'done'];

// --- riprese

const CLIPS = {
    async status() {
        await park(980, 560);
        await show(['working', 'working', 'working', 'working'], {buckets: BUSY});
        await frame(1500);
        await show(['working', 'working', 'working', 'working'], {buckets: [...BUSY.slice(1), 1900], subagent: true});
        await frame(1300);
        await show(['working', 'working', 'working', 'done'], {buckets: [...BUSY.slice(2), 1900, 1600], subagent: true});
        await frame(1300);
        await show(BLOCKED, {buckets: [...BUSY.slice(3), 1900, 1600, 1100]});
        await frame(1800);
        for (const waitMinutes of [1, 2, 3, 4]) {
            await show(BLOCKED, {waitMinutes});
            await frame(waitMinutes === 4 ? 2200 : 500);
        }
    },

    async click() {
        await show(BLOCKED, {waitMinutes: 4, buckets: BUSY});
        await park(760, 420);
        await frame(900);
        const {x, y, width} = await barRect();
        await glide(x + Math.round(width / 2) - 60, y + 14, 14);
        await sleep(200);
        await frame(900);
        await pointer('down');
        await pointer('up');
        await until('global.display.focus_window?.get_wm_class() ?? null', 'herdr-app');
        await sleep(500);
        await frame(2200);
        await focus('editor');
        await visible(true);
        await sleep(400);
        await glide(760, 420, 10);
        await frame(700);
    },

    async drag() {
        await show(BLOCKED, {waitMinutes: 4, buckets: BUSY});
        const {x, y} = await barRect();
        await park(x + 40, 300);
        await frame(500);
        await glide(x + 40, y + 14, 8);
        await pointer('down');
        await frame(400);
        await glide(60, y + 14, 14);
        await frame(500);
        await glide(1280 + 420, 16, 26);
        await pointer('up');
        await sleep(300);
        await frame(900);
        await glide(1280 + 420, 300, 8);
        await frame(1500);
        await shell(`${SETTINGS}.reset('monitor'); ${SETTINGS}.reset('position')`);
        await sleep(300);
    },

    async hide() {
        await show(BLOCKED, {waitMinutes: 4, buckets: BUSY});
        await open('video', 'video');
        await shell(`${win('video')}.move_resize_frame(true, 190, 110, 900, 540)`);
        await visible(true);
        await park(1180, 660);
        await sleep(500);
        await frame(1500);
        await shell(`${win('video')}.make_fullscreen()`);
        await visible(false);
        await sleep(700);
        await frame(2000);
        await shell(`${win('video')}.unmake_fullscreen()`);
        await visible(true);
        await sleep(700);
        await frame(1500);
        await shell(`${win('video')}.delete(global.get_current_time())`);
        await focus('editor');
        await visible(true);
    },

    async preferences() {
        await show(BLOCKED, {waitMinutes: 4, buckets: BUSY});
        await shell("Main.extensionManager.openExtensionPrefs('herdr-hud@caprowsky.github.io', '', {})");
        const prefs = "global.display.list_all_windows().find(w => w.get_title() === 'Herdr HUD')";
        await until(`!!${prefs}`, true, OPEN_MS);
        await sleep(600);
        await shell(`${prefs}.move_frame(true, 320, 110)`);
        await sleep(300);
        const rect = await shell(`(r => ({x: r.x, y: r.y}))(${prefs}.get_frame_rect())`);
        await park(rect.x + 600, rect.y + 500);
        await frame(900);
        // Cursore dell'opacità, poi interruttore «Tutta la larghezza».
        await glide(rect.x + 465, rect.y + 378, 10);
        await pointer('down');
        await glide(rect.x + 555, rect.y + 378, 10);
        await frame(500);
        await glide(rect.x + 400, rect.y + 378, 14);
        await frame(500);
        await glide(rect.x + 465, rect.y + 378, 8);
        await pointer('up');
        await frame(500);
        await glide(rect.x + 549, rect.y + 259, 10);
        await pointer('down');
        await pointer('up');
        await sleep(500);
        await frame(1600);
        await pointer('down');
        await pointer('up');
        await sleep(500);
        await frame(1300);
        await shell(`${prefs}.delete(global.get_current_time())`);
    },
};

for (let i = 0; i < 100; i++) {
    if (await shell(`!!${HUD}`).catch(() => false))
        break;
    await sleep(200);
}
await shell('Main.overview.hide()');
await shell('Main.messageTray.getSources().forEach(source => source.destroy())');
await sleep(800);
await pointer('move', 600, 600);
await pointer('move', 610, 610);
await open('editor', 'editor');
await shell(`${win('editor')}.maximize()`);
await open('herdr-app', 'herdr');
await focus('editor');
await visible(true);
await sleep(500);

for (const [name, record] of Object.entries(CLIPS)) {
    await startClip(name);
    await record();
    endClip();
}
