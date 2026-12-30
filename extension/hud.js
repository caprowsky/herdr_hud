// Unisce dati, finestre, impostazioni e barra. Vive da enable() a disable().
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {WaitTracker} from './activity.js';
import {Bar} from './bar.js';
import {HerdrClient, HerdrPoller} from './herdrClient.js';
import {indicators} from './model.js';
import {chooseMonitor, fractionFor, monitorAt, place} from './placement.js';
import {resolveLanguage, stringsFor} from './strings.js';
import {TranscriptReader} from './transcripts.js';
import {WindowTracker} from './windowTracker.js';

/** Connettori (per esempio "HDMI-1") nell'ordine degli indici dei monitor. */
function connectorsByIndex() {
    const manager = global.backend.get_monitor_manager();
    return Main.layoutManager.monitors.map(({index}) =>
        manager.get_logical_monitors()
            .find(logical => logical.get_number() === index)
            ?.get_monitors()[0]?.get_connector() ?? '');
}

export class Hud {
    constructor(settings) {
        this._settings = settings;
        this._summary = undefined;    // undefined: non ancora letto, null: Herdr non risponde
        this._drag = null;

        this._bar = new Bar();
        this._bar.connect('activated', () => this._windows.activate());
        this._bar.connect('dragged', (_bar, x, y, offset) => this._onDragged(x, y, offset));
        this._bar.connect('dropped', () => this._onDropped());
        // Alla chiusura della Shell la barra sparisce prima di disable().
        this._bar.connect('destroy', () => this._release());
        Main.layoutManager.addChrome(this._bar, {affectsStruts: false, trackFullscreen: false});
        // Sopra le finestre, ma sotto notifiche, menu e pannello.
        Main.layoutManager.uiGroup.set_child_above_sibling(this._bar, global.window_group);

        this._waits = new WaitTracker();
        this._transcripts = new TranscriptReader();
        this._poller = new HerdrPoller(new HerdrClient(), summary => {
            this._summary = summary && this._enrich(summary);
            this._render();
            this._updateVisibility();
        });
        this._windows = new WindowTracker(() => this._updateVisibility());

        this._settings.connectObject('changed', () => this._render(), this);
        global.display.connectObject(
            'in-fullscreen-changed', () => this._updateVisibility(),
            'workareas-changed', () => this._layout(),
            this);
        Main.layoutManager.connectObject('monitors-changed', () => this._layout(), this);
        Main.overview.connectObject(
            'showing', () => this._updateVisibility(),
            'hidden', () => this._updateVisibility(),
            this);
        St.ThemeContext.get_for_stage(global.stage).connectObject('changed', () => this._layout(), this);

        this._render();
        this._updateVisibility();
    }

    destroy() {
        this._bar?.destroy();
    }

    _release() {
        this._bar = null;
        this._settings.disconnectObject(this);
        global.display.disconnectObject(this);
        Main.layoutManager.disconnectObject(this);
        Main.overview.disconnectObject(this);
        St.ThemeContext.get_for_stage(global.stage).disconnectObject(this);
        this._poller.stop();
        this._transcripts.stop();
        this._windows.destroy();
    }

    /** Aggiunge ai conteggi di Herdr le attese e l'attività di Claude Code. */
    _enrich(summary) {
        const {tokens, subagents} = this._transcripts.snapshot();
        return {
            ...summary,
            subagents: summary.subagents + subagents,
            tokens,
            waitMs: this._waits.update(summary.blockedIds, Date.now()),
        };
    }

    /** I transcript si leggono solo se serve a un indicatore visibile. */
    _updateTranscripts() {
        const visible = this._settings.get_strv('indicators');
        if (this._windows.isOpen && ['tokens', 'subagents'].some(key => visible.includes(key)))
            this._transcripts.start();
        else
            this._transcripts.stop();
    }

    _render() {
        this._bar.setBackgroundOpacity(this._settings.get_int('opacity'));
        const strings = stringsFor(resolveLanguage(this._settings.get_string('language'), GLib.get_language_names()));
        this._bar.setItems(this._summary
            ? indicators(this._summary, strings.indicators, this._settings.get_strv('indicators'))
            : null, strings.unavailable);
        this._layout();
    }

    _layout() {
        if (!this._bar?.get_stage() || Main.layoutManager.monitors.length === 0)
            return;
        const monitor = this._drag?.monitor ?? chooseMonitor({
            connectors: connectorsByIndex(),
            saved: this._settings.get_string('monitor'),
            primary: Main.layoutManager.primaryIndex,
        });
        this._monitor = monitor < Main.layoutManager.monitors.length
            ? monitor : Main.layoutManager.primaryIndex;
        const full = this._settings.get_boolean('full-width');
        const natural = this._bar.naturalWidth();
        const {x, y, width} = place({
            area: Main.layoutManager.getWorkAreaForMonitor(this._monitor),
            width: natural,
            fraction: this._drag?.fraction ?? this._settings.get_double('position'),
            full,
        });
        this._bar.set_position(x, y);
        if (width !== natural)
            this._bar.set_width(width);
        this._updateVisibility();
    }

    _updateVisibility() {
        if (!this._windows || !this._bar)
            return;
        this._updateTranscripts();
        if (this._windows.isOpen) {
            this._poller.start();
        } else {
            this._poller.stop();
            this._waits.reset();
            this._summary = undefined;
        }
        this._bar.visible = this._windows.isOpen &&
            !this._windows.isActive &&
            this._summary !== undefined &&
            !Main.overview.visible &&
            !global.display.get_monitor_in_fullscreen(this._monitor);
        // Se la barra sparisce a metà trascinamento, torna alla posizione salvata.
        if (!this._bar.visible && this._drag) {
            this._drag = null;
            this._layout();
        }
    }

    _onDragged(pointerX, pointerY, offset) {
        const under = monitorAt(Main.layoutManager.monitors, pointerX, pointerY);
        const monitor = under >= 0 && !global.display.get_monitor_in_fullscreen(under) ? under : this._monitor;
        const area = Main.layoutManager.getWorkAreaForMonitor(monitor);
        this._drag = {
            monitor,
            fraction: fractionFor({area, width: this._bar.width, x: pointerX - offset}),
        };
        this._layout();
    }

    _onDropped() {
        const {monitor, fraction} = this._drag;
        this._drag = null;
        const full = this._settings.get_boolean('full-width');
        this._settings.set_string('monitor', connectorsByIndex()[monitor]);
        if (!full)
            this._settings.set_double('position', fraction);
    }
}
