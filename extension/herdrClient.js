// Lettura del socket locale di Herdr App: asincrona, con timeout, una richiesta alla volta.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {call} from './async.js';
import {parseResponse} from './model.js';

const REQUEST = '{"ls": true}\n';

export function socketPath(configDir = GLib.get_user_config_dir(), home = GLib.getenv('HERDR_APP_HOME')) {
    return GLib.build_filenamev([home || GLib.build_filenamev([configDir, 'herdr-app']), 'herdr-app.sock']);
}

export class HerdrClient {
    constructor(path = socketPath(), timeoutMs = 1000) {
        this._path = path;
        this._timeoutMs = timeoutMs;
        this._cancellable = null;
        this._timer = 0;
    }

    /** Vero se c'è un timeout in attesa. */
    get isWaiting() {
        return this._timer !== 0;
    }

    /** Restituisce i conteggi, oppure fallisce per socket assente, timeout o formato non valido. */
    async fetch() {
        this.cancel();
        const cancellable = new Gio.Cancellable();
        this._cancellable = cancellable;
        let timedOut = false;
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, this._timeoutMs, () => {
            this._timer = 0;
            timedOut = true;
            cancellable.cancel();
            return GLib.SOURCE_REMOVE;
        });
        try {
            return parseResponse(await this._request(cancellable));
        } catch (error) {
            throw timedOut ? new Error('timeout nella lettura di Herdr') : error;
        } finally {
            // Se nel frattempo è partita un'altra richiesta, il timeout è il suo.
            if (this._cancellable === cancellable)
                this._removeTimer();
        }
    }

    /** Annulla la richiesta in corso e rimuove subito il suo timeout. */
    cancel() {
        this._removeTimer();
        this._cancellable?.cancel();
        this._cancellable = null;
    }

    _removeTimer() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
    }

    async _request(cancellable) {
        const connection = await call(new Gio.SocketClient(), 'connect_async', 'connect_finish',
            Gio.UnixSocketAddress.new(this._path), cancellable);
        try {
            const output = connection.get_output_stream();
            await call(output, 'write_all_async', 'write_all_finish',
                new TextEncoder().encode(REQUEST), GLib.PRIORITY_DEFAULT, cancellable);
            const input = new Gio.DataInputStream({base_stream: connection.get_input_stream()});
            const [line] = await call(input, 'read_line_async', 'read_line_finish_utf8',
                GLib.PRIORITY_DEFAULT, cancellable);
            if (line === null)
                throw new Error('Herdr ha chiuso la connessione senza rispondere');
            return line;
        } finally {
            connection.close_async(GLib.PRIORITY_DEFAULT, null, null);
        }
    }
}

/** Legge a intervalli e passa a `onUpdate` i conteggi, oppure null se Herdr non risponde. */
export class HerdrPoller {
    constructor(client, onUpdate, intervalMs = 2000) {
        this._client = client;
        this._onUpdate = onUpdate;
        this._intervalMs = intervalMs;
        this._timer = 0;
        this._current = null;
    }

    start() {
        if (this._timer)
            return;
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, this._intervalMs, () => {
            this._poll();
            return GLib.SOURCE_CONTINUE;
        });
        this._poll();
    }

    stop() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
        this._current = null;
        this._client.cancel();
    }

    async _poll() {
        if (this._current)
            return;
        // Il gettone distingue la lettura in corso da quelle annullate da stop().
        const token = {};
        this._current = token;
        const summary = await this._client.fetch().catch(() => null);
        if (this._current !== token)
            return;
        this._current = null;
        this._onUpdate(summary);
    }
}
