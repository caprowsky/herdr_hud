import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {resolveLanguage, stringsFor} from './strings.js';

const INDICATORS = ['agents', 'working', 'subagents', 'blocked', 'wait', 'done', 'tokens', 'idle', 'spaces'];
// Ogni lingua si presenta con il proprio nome, così chi non capisce quella in uso trova la sua.
const LANGUAGE_NAMES = [['en', 'English'], ['it', 'Italiano']];

function connectedMonitors() {
    const monitors = Gdk.Display.get_default().get_monitors();
    return Array.from({length: monitors.get_n_items()}, (_, i) => monitors.get_item(i))
        .map(monitor => [monitor.get_connector(), `${monitor.get_model() ?? 'Monitor'} (${monitor.get_connector()})`]);
}

/** Menu a tendina legato a una chiave di testo; `choices` sono coppie valore ed etichetta. */
function choiceRow(settings, key, title, choices) {
    const row = new Adw.ComboRow({
        title,
        model: Gtk.StringList.new(choices.map(([, label]) => label)),
        selected: Math.max(0, choices.findIndex(([value]) => value === settings.get_string(key))),
    });
    row.connect('notify::selected', () => settings.set_string(key, choices[row.selected][0]));
    return row;
}

function monitorRow(settings, text) {
    const saved = settings.get_string('monitor');
    const connected = connectedMonitors();
    const missing = saved && !connected.some(([connector]) => connector === saved)
        ? [[saved, `${saved} (${text.disconnected})`]] : [];
    return choiceRow(settings, 'monitor', text.monitor, [['', text.primary], ...connected, ...missing]);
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

function indicatorRow(settings, key, [title, subtitle]) {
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

function buildPage(settings) {
    const text = stringsFor(resolveLanguage(settings.get_string('language'), GLib.get_language_names())).prefs;
    const fullWidth = new Adw.SwitchRow({title: text.fullWidth, subtitle: text.fullWidthHelp});
    settings.bind('full-width', fullWidth, 'active', Gio.SettingsBindFlags.DEFAULT);
    const position = percentRow(settings, {
        key: 'position',
        title: text.horizontal,
        subtitle: text.horizontalHelp,
        min: 0,
        factor: 100,
    });
    settings.bind('full-width', position, 'sensitive', Gio.SettingsBindFlags.INVERT_BOOLEAN | Gio.SettingsBindFlags.GET);

    const page = new Adw.PreferencesPage();
    page.add(group(text.position, [monitorRow(settings, text), position, fullWidth]));
    page.add(group(text.appearance, [
        percentRow(settings, {key: 'opacity', title: text.opacity, subtitle: '', min: 20, factor: 1}),
        choiceRow(settings, 'language', text.language, [['', text.automatic], ...LANGUAGE_NAMES]),
    ]));
    page.add(group(text.indicators, INDICATORS.map(key => indicatorRow(settings, key, text.rows[key]))));
    return page;
}

export default class HerdrHudPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        let page = buildPage(settings);
        window.add(page);
        // La finestra cambia lingua subito, quando il menu a tendina ha finito di chiudersi.
        let rebuild = 0;
        const changed = settings.connect('changed::language', () => {
            rebuild ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                rebuild = 0;
                window.remove(page);
                page = buildPage(settings);
                window.add(page);
                return GLib.SOURCE_REMOVE;
            });
        });
        window.connect('close-request', () => {
            if (rebuild)
                GLib.source_remove(rebuild);
            settings.disconnect(changed);
            return false;
        });
    }
}
