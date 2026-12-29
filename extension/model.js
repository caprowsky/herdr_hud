// Dal JSON di Herdr ai conteggi e ai testi della barra. Nessuna dipendenza da GNOME.

const STATUSES = ['working', 'blocked', 'done', 'idle'];

const INDICATORS = [
    {key: 'agents', symbol: '', one: 'agente', many: 'agenti'},
    {key: 'working', symbol: '●', one: 'al lavoro', many: 'al lavoro'},
    {key: 'blocked', symbol: '▲', one: 'per te', many: 'per te'},
    {key: 'done', symbol: '✓', one: 'finito', many: 'finiti'},
    {key: 'idle', symbol: '‖', one: 'in pausa', many: 'in pausa'},
    {key: 'spaces', symbol: '', one: 'spazio', many: 'spazi'},
];

export const DEFAULT_VISIBLE = ['agents', 'working', 'blocked', 'done'];

function list(value, name) {
    if (!Array.isArray(value))
        throw new Error(`risposta di Herdr senza "${name}"`);
    return value;
}

/** Converte la risposta di `ls` nei conteggi. Lancia un errore se il formato non è quello atteso. */
export function parseResponse(text) {
    const spaces = list(JSON.parse(text)?.spaces, 'spaces');
    // `status` è null nei terminali senza agente.
    const statuses = spaces
        .flatMap(space => list(space?.tabs, 'tabs'))
        .flatMap(tab => list(tab?.terminals, 'terminals'))
        .map(terminal => {
            if (terminal === null || typeof terminal !== 'object')
                throw new Error('terminale non valido nella risposta di Herdr');
            return terminal.status;
        })
        .filter(status => typeof status === 'string');

    const counts = Object.fromEntries(
        STATUSES.map(status => [status, statuses.filter(s => s === status).length]));
    return {agents: statuses.length, ...counts, spaces: spaces.length};
}

/** Indicatori da mostrare: gli zeri si nascondono, tranne il totale degli agenti. */
export function indicators(summary, visible = DEFAULT_VISIBLE) {
    return INDICATORS
        .filter(({key}) => visible.includes(key) && (key === 'agents' || summary[key] > 0))
        .map(({key, symbol, one, many}) => {
            const count = summary[key];
            return {key, text: `${symbol} ${count} ${count === 1 ? one : many}`.trim()};
        });
}
