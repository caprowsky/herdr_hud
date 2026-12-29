import {parseLine, sparkline, TokenWindow, WaitTracker} from '../extension/activity.js';
import {equal, test} from './harness.js';

const NOW = Date.parse('2026-12-29T12:00:00Z');
const line = (extra = {}, message = {}) => JSON.stringify({
    type: 'assistant', timestamp: '2026-12-29T12:00:00Z', ...extra,
    message: {id: 'm1', stop_reason: 'tool_use', usage: {output_tokens: 50}, ...message},
});

test('riga di transcript del modello', () => {
    equal(parseLine(line()), {finished: false, message: {id: 'm1', time: NOW, tokens: 50}});
    equal(parseLine(line({}, {stop_reason: 'end_turn'})).finished, true);
});

test('righe senza token', () => {
    equal(parseLine('{"type":"user","message":{}}'), {finished: false, message: null});
    equal(parseLine('{"type":"user","x":{"type":"assistant"}}'), {finished: false, message: null});
    equal(parseLine('{"type":"system","x":{"type":"assistant"}}'), null);
    equal(parseLine('{"type":"summary"}'), null);
    equal(parseLine('ronca"type":"assistant"}'), null);
    equal(parseLine(line({timestamp: 'ieri'})).message, null);
    equal(parseLine(line({}, {usage: undefined})).message, null);
    equal(parseLine('{"type":"assistant"}').message, null);
});

test('sparkline: zero in basso, il massimo in alto, i valori piccoli si vedono', () => {
    equal(sparkline([0, 1, 50, 100]), '▁▂▅█');
});

test('media dell\'ultimo minuto, senza contare due volte lo stesso messaggio', () => {
    const window = new TokenWindow();
    window.add({id: 'a', time: NOW - 10_000, tokens: 600});
    window.add({id: 'a', time: NOW - 9_000, tokens: 600});
    window.add({id: 'b', time: NOW - 70_000, tokens: 300});
    equal(window.stats(NOW), {rate: 10, spark: '▁▁▁▁▁▅▁█'});
});

test('i messaggi vecchi escono dalla finestra', () => {
    const window = new TokenWindow();
    equal(window.stats(NOW), null);
    window.add({id: 'a', time: NOW, tokens: 600});
    equal(window.stats(NOW + 120_000).rate, 0);
    equal(window.stats(NOW + 240_000), null);
});

test('attesa più lunga, che riparte se il terminale si sblocca', () => {
    const waits = new WaitTracker();
    equal(waits.update([], NOW), 0);
    equal(waits.update(['a'], NOW), 0);
    equal(waits.update(['a', 'b'], NOW + 5000), 5000);
    equal(waits.update(['b'], NOW + 6000), 1000);
    equal(waits.update(['a', 'b'], NOW + 7000), 2000);
    waits.reset();
    equal(waits.update(['b'], NOW + 8000), 0);
});
