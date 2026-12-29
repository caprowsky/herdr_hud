import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const INDICATORS = [
    ['agents', 'Agenti', 'Totale degli agenti aperti'],
    ['working', 'Al lavoro', 'Stanno lavorando'],
    ['subagents', 'Subagenti', 'Subagenti attivi, di Herdr e di Claude Code'],
    ['blocked', 'Per te', 'Aspettano una tua risposta o autorizzazione'],
    ['wait', 'Attesa più lunga', 'Accanto a «Per te», da un minuto in su'],
    ['done', 'Finiti', 'Hanno finito e non li hai ancora guardati'],
    ['tokens', 'Token al secondo', 'Claude Code: media dell\'ultimo minuto e andamento degli ultimi 4'],
    ['idle', 'In pausa', 'Fermi, già visti'],
    ['spaces', 'Spazi', 'Numero di spazi aperti'],
];

function connectedMonitors() {
    const monitors = Gdk.Display.get_default().get_monitors();
    return Array.from({length: monitors.get_n_items()}, (_, i) => monitors.get_item(i))
        .map(monitor => ({
            connector: monitor.get_connector(),
            label: `${monitor.get_model() ?? 'Monitor'} (${monitor.get_connector()})`,
        }));
}

function monitorRow(settings) {
    const saved = settings.get_string('monitor');
    const connected = connectedMonitors();
    const missing = saved && !connected.some(({connector}) => connector === saved)
        ? [{connector: saved, label: `${saved} (non collegato)`}] : [];
    const choices = [{connector: '', label: 'Principale'}, ...connected, ...missing];
    const row = new Adw.ComboRow({
        title: 'Monitor',
        model: Gtk.StringList.new(choices.map(({label}) => label)),
        selected: choices.findIndex(({connector}) => connector === saved),
    });
    row.connect('notify::selected', () =>
        settings.set_string('monitor', choices[row.selected].connector));
    return row;
}

/** Cursore che mostra percentuali; `factor` converte dal valore salvato alla percentuale. */
function percentRow(settings, {key, title, subtitle, min, factor}) {
    const isInt = factor === 1;
    const read = () => (isInt ? settings.get_int(key) : settings.get_double(key)) * factor;
    const scale = new Gtk.Scale({
        adjustment: new Gtk.Adjustment({lower: min, upper: 100, step_increment: 1, page_increment: 10, value: read()}),
        digits: 0,
        draw_value: true,
        value_pos: Gtk.PositionType.LEFT,
        width_request: 240,
        valign: Gtk.Align.CENTER,
    });
    scale.set_format_value_func((_scale, value) => `${Math.round(value)}%`);
    scale.connect('value-changed', () => {
        const value = Math.round(scale.get_value());
        if (value === Math.round(read()))
            return;
        if (isInt)
            settings.set_int(key, value);
        else
            settings.set_double(key, value / factor);
    });
    const row = new Adw.ActionRow({title, subtitle});
    row.add_suffix(scale);
    return row;
}

function indicatorRow(settings, [key, title, subtitle]) {
    const row = new Adw.SwitchRow({title, subtitle, active: settings.get_strv('indicators').includes(key)});
    row.connect('notify::active', () => {
        const others = settings.get_strv('indicators').filter(other => other !== key);
        settings.set_strv('indicators', row.active ? [...others, key] : others);
    });
    return row;
}

function group(title, rows) {
    const result = new Adw.PreferencesGroup({title});
    rows.forEach(row => result.add(row));
    return result;
}

export default class HerdrHudPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const fullWidth = new Adw.SwitchRow({
            title: 'Tutta la larghezza',
            subtitle: 'Copre anche schede e pulsanti delle finestre massimizzate',
        });
        settings.bind('full-width', fullWidth, 'active', Gio.SettingsBindFlags.DEFAULT);
        const position = percentRow(settings, {
            key: 'position',
            title: 'Posizione orizzontale',
            subtitle: '0% a sinistra, 100% a destra; puoi anche trascinare la barra',
            min: 0,
            factor: 100,
        });
        settings.bind('full-width', position, 'sensitive', Gio.SettingsBindFlags.INVERT_BOOLEAN | Gio.SettingsBindFlags.GET);

        const page = new Adw.PreferencesPage();
        page.add(group('Posizione', [monitorRow(settings), position, fullWidth]));
        page.add(group('Aspetto', [
            percentRow(settings, {key: 'opacity', title: 'Opacità dello sfondo', subtitle: '', min: 20, factor: 1}),
        ]));
        page.add(group('Indicatori', INDICATORS.map(indicator => indicatorRow(settings, indicator))));
        window.add(page);
    }
}
