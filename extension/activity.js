// Token e subagenti dai transcript di Claude Code, attese dagli stati di Herdr. Nessuna dipendenza da GNOME.

export const RATE_MS = 60_000;
export const BUCKET_MS = 30_000;
export const BUCKETS = 8;
const HISTORY_MS = BUCKET_MS * BUCKETS;
const LEVELS = '▁▂▃▄▅▆▇█';

/**
 * Legge una riga di transcript. Restituisce null se non riguarda la conversazione, altrimenti
 * `finished` (il turno è concluso) e, per le risposte del modello, `message` con i token prodotti.
 */
export function parseLine(line) {
    // Le righe con immagini arrivano a qualche MB: si analizzano solo quelle del modello.
    if (!line.includes('"type":"assistant"'))
        return line.includes('"type":"user"') ? {finished: false, message: null} : null;
    let entry;
    try {
        entry = JSON.parse(line);
    } catch {
        return null;
    }
    if (entry?.type !== 'assistant')
        return entry?.type === 'user' ? {finished: false, message: null} : null;
    const {id, usage, stop_reason: stopReason} = entry.message ?? {};
    const time = Date.parse(entry.timestamp);
    const tokens = usage?.output_tokens;
    return {
        finished: stopReason === 'end_turn',
        message: id && Number.isFinite(time) && Number.isFinite(tokens) ? {id, time, tokens} : null,
    };
}

export function sparkline(values) {
    const max = Math.max(...values);
    return values
        .map(value => (value > 0 ? LEVELS[Math.max(1, Math.round(value / max * (LEVELS.length - 1)))] : LEVELS[0]))
        .join('');
}

/** Messaggi degli ultimi minuti. Una risposta occupa più righe con lo stesso id e lo stesso totale. */
export class TokenWindow {
    constructor() {
        this._messages = new Map();
    }

    add({id, time, tokens}) {
        if (!this._messages.has(id))
            this._messages.set(id, {time, tokens});
    }

    /** Media dell'ultimo minuto e andamento, oppure null se negli ultimi minuti non c'è nulla. */
    stats(now) {
        this._messages = new Map([...this._messages].filter(([, {time}]) => now - time < HISTORY_MS));
        const messages = [...this._messages.values()];
        const sum = list => list.reduce((total, {tokens}) => total + tokens, 0);
        if (sum(messages) === 0)
            return null;
        const age = ({time}) => Math.max(0, now - time);
        const buckets = Array.from({length: BUCKETS}, (_, i) =>
            sum(messages.filter(message => Math.floor(age(message) / BUCKET_MS) === BUCKETS - 1 - i)));
        return {
            rate: Math.round(sum(messages.filter(message => age(message) < RATE_MS)) / (RATE_MS / 1000)),
            spark: sparkline(buckets),
        };
    }
}

/** Da quanto aspettano i terminali bloccati. Herdr non lo dice: si conta da quando il HUD li vede. */
export class WaitTracker {
    constructor() {
        this._since = new Map();
    }

    /** Restituisce l'attesa più lunga in millisecondi. */
    update(ids, now) {
        this._since = new Map(ids.map(id => [id, this._since.get(id) ?? now]));
        return Math.max(0, ...[...this._since.values()].map(since => now - since));
    }

    reset() {
        this._since = new Map();
    }
}
