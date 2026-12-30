// Segue i transcript di Claude Code modificati di recente: asincrono, legge solo le righe nuove.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {parseLine, TokenWindow} from './activity.js';
import {call} from './async.js';

const RECENT_MINUTES = 5;
const MAX_READ = 1024 * 1024;    // per file e per lettura: oltre, si riparte dalla coda
const NEWLINE = 10;

export function transcriptsDir(home = GLib.get_home_dir(), config = GLib.getenv('CLAUDE_CONFIG_DIR')) {
    return GLib.build_filenamev([config || GLib.build_filenamev([home, '.claude']), 'projects']);
}

export class TranscriptReader {
    constructor(dir = transcriptsDir(), intervalMs = 5000) {
        this._dir = dir;
        this._intervalMs = intervalMs;
        this._timer = 0;
        this._cancellable = null;
        this._search = null;
        this._reset();
    }

    /** Vero se il processo `find` è in corso. */
    get isSearching() {
        return this._search !== null;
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
        this._cancellable?.cancel();
        this._cancellable = null;
        this._search?.force_exit();
        this._search = null;
        this._reset();
    }

    /** `{tokens: {rate, spark} | null, subagents}` */
    snapshot(now = Date.now()) {
        const subagents = [...this._files]
            .filter(([path, {finished}]) => path.includes('/subagents/') && !finished).length;
        return {tokens: this._window.stats(now), subagents};
    }

    _reset() {
        this._window = new TokenWindow();
        this._files = new Map();
    }

    async _poll() {
        if (this._cancellable)
            return;
        const cancellable = new Gio.Cancellable();
        this._cancellable = cancellable;
        try {
            const recent = await this._recent(cancellable);
            if (cancellable.is_cancelled())
                return;
            const paths = new Set(recent.map(({path}) => path));
            this._files = new Map([...this._files].filter(([path]) => paths.has(path)));
            for (const {path, size} of recent) {
                // Un transcript illeggibile o appena cancellato non ferma gli altri.
                await this._read(path, size, cancellable).catch(() => {});
                if (cancellable.is_cancelled())
                    return;
            }
        } catch {
            // Cartella assente o lettura annullata: l'indicatore resta nascosto.
        } finally {
            if (this._cancellable === cancellable)
                this._cancellable = null;
        }
    }

    /** L'elenco passa da `find` per non scorrere centinaia di file dentro la Shell. */
    async _recent(cancellable) {
        const process = Gio.Subprocess.new([
            'find', this._dir, '-name', '*.jsonl', '-mmin', `-${RECENT_MINUTES}`,
            // Le sessioni di servizio di claude-mem non sono lavoro degli agenti.
            '-not', '-path', '*claude-mem-observer-sessions*',
            '-printf', '%s %p\\n',
        ], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        this._search = process;
        const [, output] = await call(process, 'communicate_utf8_async', 'communicate_utf8_finish', null, cancellable)
            .finally(() => {
                if (this._search === process)
                    this._search = null;
            });
        return output.split('\n').filter(Boolean).map(line => {
            const space = line.indexOf(' ');
            return {size: Number(line.slice(0, space)), path: line.slice(space + 1)};
        });
    }

    async _read(path, size, cancellable) {
        const known = this._files.get(path) ?? {offset: 0, finished: false};
        const from = size < known.offset ? 0 : known.offset;
        const start = Math.max(from, size - MAX_READ);
        if (start === size)
            return;
        const bytes = await this._bytes(path, start, size - start, cancellable);
        if (cancellable.is_cancelled())
            return;
        // L'ultima riga può essere ancora in scrittura: si rilegge la prossima volta.
        const end = bytes.lastIndexOf(NEWLINE) + 1;
        // Se si parte a metà file la prima riga è tronca, e parseLine la scarta.
        const entries = new TextDecoder().decode(bytes.subarray(0, end))
            .split('\n').map(parseLine).filter(Boolean);
        entries.forEach(({message}) => message && this._window.add(message));
        this._files.set(path, {offset: start + end, finished: entries.at(-1)?.finished ?? known.finished});
    }

    async _bytes(path, start, length, cancellable) {
        const stream = await call(Gio.File.new_for_path(path), 'read_async', 'read_finish',
            GLib.PRIORITY_LOW, cancellable);
        try {
            stream.seek(start, GLib.SeekType.SET, cancellable);
            const buffer = new Uint8Array(length);
            let filled = 0;
            while (filled < length) {
                const chunk = await call(stream, 'read_bytes_async', 'read_bytes_finish',
                    length - filled, GLib.PRIORITY_LOW, cancellable);
                if (chunk.get_size() === 0)
                    break;
                buffer.set(chunk.toArray(), filled);
                filled += chunk.get_size();
            }
            return buffer.subarray(0, filled);
        } finally {
            stream.close_async(GLib.PRIORITY_LOW, null, null);
        }
    }
}
