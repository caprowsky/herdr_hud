import {formatWait, indicators, parseResponse} from '../extension/model.js';
import {stringsFor} from '../extension/strings.js';
import {equal, test, throws} from './harness.js';

const EN = stringsFor('en').indicators;
const IT = stringsFor('it').indicators;

const terminal = (status, app = 'claude-code') => ({terminal: 't1', app, status, sub_agents: []});
const space = (...terminals) => ({name: 's', tabs: [{name: 't', terminals}]});
const parse = value => parseResponse(JSON.stringify(value));

test('conta i quattro stati su più spazi', () => {
    equal(parse({spaces: [
        space(terminal('working'), terminal('blocked')),
        space(terminal('done'), terminal('idle'), terminal('blocked')),
    ]}), {agents: 5, working: 1, blocked: 2, done: 1, idle: 1, spaces: 2, subagents: 0, blockedIds: ['t1', 't1']});
});

test('nessuno spazio aperto', () => {
    equal(parse({spaces: []}),
        {agents: 0, working: 0, blocked: 0, done: 0, idle: 0, spaces: 0, subagents: 0, blockedIds: []});
});

test('un terminale senza agente non viene contato', () => {
    equal(parse({spaces: [space(terminal(null, null), terminal(null, 'vim'), terminal('idle'))]}).agents, 1);
});

test('uno stato sconosciuto entra solo nel totale', () => {
    equal(parse({spaces: [space(terminal('nuovo'), terminal('toString'))]}),
        {agents: 2, working: 0, blocked: 0, done: 0, idle: 0, spaces: 1, subagents: 0, blockedIds: []});
});

test('i sotto-agenti non si aggiungono al totale', () => {
    equal(parse({spaces: [space({...terminal('working'), sub_agents: [terminal('working')]})]}).agents, 1);
});

test('risposte non valide', () => {
    throws(() => parseResponse('{'), 'JSON troncato');
    throws(() => parse(null), 'null');
    throws(() => parse({error: 'x'}), 'senza spaces');
    throws(() => parse({spaces: [{}]}), 'senza tabs');
    throws(() => parse({spaces: [{tabs: [{}]}]}), 'senza terminals');
    throws(() => parse({spaces: [space(null)]}), 'terminale null');
});

const summary = {agents: 4, working: 1, blocked: 2, done: 1, idle: 0, spaces: 3};

const texts = (...args) => indicators(...args).map(i => i.text);

test('indicatori nell\'ordine delle specifiche, senza zeri', () => {
    equal(texts(summary, IT), ['4 agenti', '● 1 al lavoro', '▲ 2 per te', '✓ 1 finito']);
    equal(texts(summary, EN), ['4 agents', '● 1 working', '▲ 2 waiting', '✓ 1 finished']);
});

test('il totale resta anche a zero', () => {
    const zero = {agents: 0, working: 0, blocked: 0, done: 0, idle: 0, spaces: 0};
    equal(texts(zero, IT), ['0 agenti']);
    equal(texts(zero, EN), ['0 agents']);
});

test('singolari, plurali e indicatori facoltativi', () => {
    const all = ['agents', 'working', 'blocked', 'done', 'idle', 'spaces'];
    const counts = {agents: 1, working: 0, blocked: 0, done: 2, idle: 3, spaces: 1};
    equal(texts(counts, IT, all), ['1 agente', '✓ 2 finiti', '‖ 3 in pausa', '1 spazio']);
    equal(texts(counts, EN, all), ['1 agent', '✓ 2 finished', '‖ 3 idle', '1 space']);
    equal(texts(summary, IT, ['spaces']), ['3 spazi']);
    equal(texts(summary, EN, ['spaces']), ['3 spaces']);
});

test('sotto-agenti di Herdr attivi, a ogni livello', () => {
    const nested = {...terminal('working'), sub_agents: [terminal('blocked'), terminal('done')]};
    equal(parse({spaces: [space({...terminal('idle'), sub_agents: [nested, null]})]}).subagents, 2);
    equal(parse({spaces: [space({status: 'idle'})]}).subagents, 0);
});

test('formato dell\'attesa', () => {
    equal([0, 59_999, 60_000, 59 * 60_000, 65 * 60_000].map(formatWait), ['', '', '1m', '59m', '1h 05m']);
});

test('attesa, subagenti e token nella barra', () => {
    const full = {...summary, subagents: 3, waitMs: 240_000, tokens: {rate: 84, spark: '▁▂█'}};
    equal(texts(full, IT),
        ['4 agenti', '● 1 al lavoro', '▲ 2 per te · 4m', '⑂ 3 subagenti', '✓ 1 finito', '⚡ 84 tok/s ▁▂█']);
    equal(texts(full, EN),
        ['4 agents', '● 1 working', '▲ 2 waiting · 4m', '⑂ 3 subagents', '✓ 1 finished', '⚡ 84 tok/s ▁▂█']);
    equal(texts(full, IT, ['blocked']), ['▲ 2 per te']);
    equal(texts({...full, tokens: null}, EN, ['tokens']), []);
});
