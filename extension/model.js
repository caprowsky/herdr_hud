// Dal JSON di Herdr ai conteggi e ai testi della barra. Nessuna dipendenza da GNOME.

const STATUSES = ['working', 'blocked', 'done', 'idle'];

const INDICATORS = [
    {key: 'agents', symbol: '', one: 'agente', many: 'agenti'},
    {key: 'working', symbol: '●', one: 'al lavoro', many: 'al lavoro'},
    {key: 'blocked', symbol: '▲', one: 'per te', many: 'per te'},
    {key: 'subagents', symbol: '⑂', one: 'subagente', many: 'subagenti'},
    {key: 'done', symbol: '✓', one: 'finito', many: 'finiti'},
    {key: 'idle', symbol: '‖', one: 'in pausa', many: 'in pausa'},
    {key: 'spaces', symbol: '', one: 'spazio', many: 'spazi'},
];

export const DEFAULT_VISIBLE = ['agents', 'working', 'subagents', 'blocked', 'wait', 'done', 'tokens'];

function list(value, name) {
    if (!Array.isArray(value))
        throw new Error(`risposta di Herdr senza "${name}"`);
    return value;
}

/** Sotto-agenti attivi (terminali avviati da un agente con `hc run`), a ogni livello. */
function activeSubAgents(terminal) {
    const children = Array.isArray(terminal?.sub_agents) ? terminal.sub_agents : [];
    return children.reduce((total, child) =>
        total + (['working', 'blocked'].includes(child?.status) ? 1 : 0) + activeSubAgents(child), 0);
}

/** Attesa in minuti e ore; vuota sotto il minuto. */
export function formatWait(ms) {
    const minutes = Math.floor(ms / 60_000);
    if (minutes < 1)
        return '';
    return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/** Converte la risposta di `ls` nei conteggi. Lancia un errore se il formato non è quello atteso. */
export function parseResponse(text) {
    const spaces = list(JSON.parse(text)?.spaces, 'spaces');
    // `status` è null nei terminali senza agente.
    const terminals = spaces
        .flatMap(space => list(space?.tabs, 'tabs'))
        .flatMap(tab => list(tab?.terminals, 'terminals'))
        .map(terminal => {
            if (terminal === null || typeof terminal !== 'object')
                throw new Error('terminale non valido nella risposta di Herdr');
            return terminal;
        });
    const statuses = terminals.map(({status}) => status).filter(status => typeof status === 'string');

    const counts = Object.fromEntries(
        STATUSES.map(status => [status, statuses.filter(s => s === status).length]));
    return {
        agents: statuses.length,
        ...counts,
        spaces: spaces.length,
        subagents: terminals.reduce((total, terminal) => total + activeSubAgents(terminal), 0),
        blockedIds: terminals.filter(({status}) => status === 'blocked').map(({terminal}) => terminal),
    };
}

/**
 * Indicatori da mostrare: gli zeri si nascondono, tranne il totale degli agenti.
 * `summary.waitMs` è l'attesa più lunga, `summary.tokens` è `{rate, spark}` o null.
 */
export function indicators(summary, visible = DEFAULT_VISIBLE) {
    const wait = visible.includes('wait') ? formatWait(summary.waitMs ?? 0) : '';
    const counts = INDICATORS
        .filter(({key}) => visible.includes(key) && (key === 'agents' || summary[key] > 0))
        .map(({key, symbol, one, many}) => {
            const count = summary[key];
            const text = `${symbol} ${count} ${count === 1 ? one : many}`.trim();
            return {key, text: key === 'blocked' && wait ? `${text} · ${wait}` : text};
        });
    const {tokens} = summary;
    return visible.includes('tokens') && tokens
        ? [...counts, {key: 'tokens', text: `⚡ ${tokens.rate} tok/s ${tokens.spark}`}]
        : counts;
}
