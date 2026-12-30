// Finestre d'esempio per le GIF: gjs -m demoWindow.js <classe> <editor|herdr|video>
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';

const [wmClass, kind] = ARGV;
const CODE = `export function total(items) {
    return items
        .map(({price, quantity}) => price * quantity)
        .reduce((sum, value) => sum + value, 0);
}

export function withDiscount(amount, percent) {
    if (percent < 0 || percent > 100)
        throw new RangeError('percent must be between 0 and 100');
    return amount - amount * percent / 100;
}

export function format(amount, currency = 'EUR') {
    return new Intl.NumberFormat('en', {
        style: 'currency',
        currency,
    }).format(amount);
}`;
const ITALIAN = GLib.getenv('SESSION_LANG') === 'it';
const AGENTS = ITALIAN ? [
    ['agente 1', '● al lavoro', 'Scrivo i test di total()'],
    ['agente 2', '▲ aspetta te', 'Posso lanciare la migrazione?  [s/n]'],
    ['agente 3', '● al lavoro', 'Leggo le issue aperte'],
    ['agente 4', '✓ finito', 'Tutti i controlli superati'],
] : [
    ['agent 1', '● working', 'Writing the tests for total()'],
    ['agent 2', '▲ waiting', 'May I run the migration?  [y/n]'],
    ['agent 3', '● working', 'Reading the open issues'],
    ['agent 4', '✓ finished', 'All checks passed'],
];

GLib.set_prgname(wmClass);
Gtk.init();
Gtk.Settings.get_default().gtk_application_prefer_dark_theme = true;
const css = new Gtk.CssProvider();
css.load_from_string(`
    .editor { background: #241a28; color: #e6dbe8; font: 17px "Ubuntu Mono"; }
    .herdr { background: #1d1420; }
    .agent { background: #2b1d2e; color: #f3e9f2; border-radius: 6px; padding: 18px; font: 16px "Ubuntu Mono"; }
    .waiting { box-shadow: inset 0 0 0 2px #ffc046; }
    .waiting .state { color: #ffc046; }
    .video { background: linear-gradient(160deg, #143642, #0f8b8d 60%, #ec9a29); }
    .play { color: #fff; font: 84px "Ubuntu Sans"; }
`);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), css, 800);

const label = (text, ...classes) => new Gtk.Label({label: text, xalign: 0, css_classes: classes});

function editor() {
    return new Gtk.Label({label: CODE, xalign: 0, yalign: 0, css_classes: ['editor'],
        hexpand: true, vexpand: true, margin_start: 250, margin_top: 40});
}

function herdr() {
    const grid = new Gtk.Grid({column_spacing: 12, row_spacing: 12, css_classes: ['herdr'],
        column_homogeneous: true, row_homogeneous: true,
        margin_start: 12, margin_end: 12, margin_top: 12, margin_bottom: 12});
    AGENTS.forEach(([name, state, text], i) => {
        const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 12, hexpand: true, vexpand: true,
            css_classes: state.startsWith('▲') ? ['agent', 'waiting'] : ['agent']});
        [label(name), label(state, 'state'), label(text)].forEach(child => box.append(child));
        grid.attach(box, i % 2, Math.floor(i / 2), 1, 1);
    });
    return grid;
}

const video = () => new Gtk.Label({label: '▶', css_classes: ['play'], hexpand: true, vexpand: true});

const TITLES = {editor: ' ', herdr: ITALIAN ? 'Herdr App (finestra d\'esempio)' : 'Herdr App (stand-in)', video: 'Video'};
const window = new Gtk.Window({title: TITLES[kind], default_width: 860, default_height: 500, css_classes: [kind]});
window.set_child({editor, herdr, video}[kind]());
const loop = new GLib.MainLoop(null, false);
window.connect('close-request', () => loop.quit());
window.present();
loop.run();
