// Testi dell'interfaccia in inglese e in italiano. Nessuna dipendenza da GNOME.

const STRINGS = {
    en: {
        unavailable: 'data not available',
        indicators: {
            agents: ['agent', 'agents'],
            working: ['working', 'working'],
            blocked: ['waiting', 'waiting'],
            subagents: ['subagent', 'subagents'],
            done: ['finished', 'finished'],
            idle: ['idle', 'idle'],
            spaces: ['space', 'spaces'],
        },
        prefs: {
            position: 'Position',
            monitor: 'Monitor',
            primary: 'Primary',
            disconnected: 'not connected',
            horizontal: 'Horizontal position',
            horizontalHelp: '0% is the left edge, 100% the right one; you can also drag the bar',
            fullWidth: 'Full width',
            fullWidthHelp: 'Also covers the tabs and buttons of maximized windows',
            appearance: 'Appearance',
            opacity: 'Background opacity',
            language: 'Language',
            automatic: 'Automatic',
            indicators: 'Indicators',
            rows: {
                agents: ['Agents', 'Total number of open agents'],
                working: ['Working', 'They are working'],
                subagents: ['Subagents', 'Active subagents, from Herdr and Claude Code'],
                blocked: ['Waiting', 'They need your answer or permission'],
                wait: ['Longest wait', 'Next to “Waiting”, from one minute up'],
                done: ['Finished', 'They have finished and you haven\'t looked at them yet'],
                tokens: ['Tokens per second', 'Claude Code: average of the last minute and trend of the last 4'],
                idle: ['Idle', 'Stopped, already seen'],
                spaces: ['Spaces', 'Number of open spaces'],
            },
        },
    },
    it: {
        unavailable: 'dati non disponibili',
        indicators: {
            agents: ['agente', 'agenti'],
            working: ['al lavoro', 'al lavoro'],
            blocked: ['per te', 'per te'],
            subagents: ['subagente', 'subagenti'],
            done: ['finito', 'finiti'],
            idle: ['in pausa', 'in pausa'],
            spaces: ['spazio', 'spazi'],
        },
        prefs: {
            position: 'Posizione',
            monitor: 'Monitor',
            primary: 'Principale',
            disconnected: 'non collegato',
            horizontal: 'Posizione orizzontale',
            horizontalHelp: '0% a sinistra, 100% a destra; puoi anche trascinare la barra',
            fullWidth: 'Tutta la larghezza',
            fullWidthHelp: 'Copre anche schede e pulsanti delle finestre massimizzate',
            appearance: 'Aspetto',
            opacity: 'Opacità dello sfondo',
            language: 'Lingua',
            automatic: 'Automatica',
            indicators: 'Indicatori',
            rows: {
                agents: ['Agenti', 'Totale degli agenti aperti'],
                working: ['Al lavoro', 'Stanno lavorando'],
                subagents: ['Subagenti', 'Subagenti attivi, di Herdr e di Claude Code'],
                blocked: ['Per te', 'Aspettano una tua risposta o autorizzazione'],
                wait: ['Attesa più lunga', 'Accanto a «Per te», da un minuto in su'],
                done: ['Finiti', 'Hanno finito e non li hai ancora guardati'],
                tokens: ['Token al secondo', 'Claude Code: media dell\'ultimo minuto e andamento degli ultimi 4'],
                idle: ['In pausa', 'Fermi, già visti'],
                spaces: ['Spazi', 'Numero di spazi aperti'],
            },
        },
    },
};

export const LANGUAGES = Object.keys(STRINGS);

/**
 * Lingua da usare: quella scelta nelle preferenze, altrimenti la prima tradotta tra quelle del
 * sistema (per esempio `['it_IT.UTF-8', 'it', 'C']`), altrimenti l'inglese.
 */
export function resolveLanguage(chosen, systemLanguages) {
    const candidates = [chosen, ...systemLanguages.map(name => name.split(/[_.@]/)[0])];
    return candidates.find(language => LANGUAGES.includes(language)) ?? 'en';
}

export function stringsFor(language) {
    return STRINGS[language];
}
