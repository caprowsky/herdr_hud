// Segue le finestre di Herdr App: se ce n'è una, se è attiva, come portarla in primo piano.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const WM_CLASS = 'herdr-app';

const isHerdr = window => window?.get_wm_class()?.toLowerCase() === WM_CLASS;

export class WindowTracker {
    constructor(onChange) {
        this._onChange = onChange;
        this._watched = new Set();
        global.display.connectObject(
            'window-created', (_display, window) => {
                this._watch(window);
                this._onChange();
            },
            'notify::focus-window', () => this._onChange(),
            this);
        global.display.list_all_windows().forEach(window => this._watch(window));
    }

    get isOpen() {
        return this._windows().length > 0;
    }

    get isActive() {
        return isHerdr(global.display.focus_window);
    }

    activate() {
        const [latest] = this._windows().sort((a, b) => b.get_user_time() - a.get_user_time());
        if (latest)
            Main.activateWindow(latest);
    }

    destroy() {
        global.display.disconnectObject(this);
        this._watched.forEach(window => window.disconnectObject(this));
        this._watched.clear();
    }

    _windows() {
        return [...this._watched].filter(isHerdr);
    }

    // Su Wayland la classe può arrivare dopo la creazione della finestra.
    _watch(window) {
        if (this._watched.has(window))
            return;
        this._watched.add(window);
        window.connectObject(
            'notify::wm-class', () => this._onChange(),
            'unmanaged', () => {
                window.disconnectObject(this);
                this._watched.delete(window);
                this._onChange();
            },
            this);
    }
}
