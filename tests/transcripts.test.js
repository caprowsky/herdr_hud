import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import {TranscriptReader, transcriptsDir} from '../extension/transcripts.js';
import {equal, sleep, test} from './harness.js';

const entry = (id, tokens, stop = 'tool_use') => `${JSON.stringify({
    type: 'assistant', timestamp: new Date().toISOString(),
    message: {id, stop_reason: stop, usage: {output_tokens: tokens}},
})}\n`;

function append(path, text) {
    const stream = Gio.File.new_for_path(path).append_to(Gio.FileCreateFlags.NONE, null);
    stream.write_all(text, null);
    stream.close(null);
}

async function withReader(fn) {
    const dir = GLib.dir_make_tmp('herdr-hud-XXXXXX');
    GLib.mkdir_with_parents(`${dir}/p/s/subagents`, 0o700);
    GLib.mkdir_with_parents(`${dir}/x-claude-mem-observer-sessions`, 0o700);
    const reader = new TranscriptReader(dir, 40);
    try {
        await fn(reader, dir);
    } finally {
        reader.stop();
        Gio.Subprocess.new(['rm', '-r', dir], Gio.SubprocessFlags.NONE).wait(null);
    }
}

const rate = reader => reader.snapshot().tokens?.rate ?? null;

test('cartella dei transcript', () => {
    equal(transcriptsDir('/h', null), '/h/.claude/projects');
    equal(transcriptsDir('/h', '/c'), '/c/projects');
});

test('legge solo le righe nuove e aspetta quelle incomplete', () => withReader(async (reader, dir) => {
    const file = `${dir}/p/s.jsonl`;
    append(file, entry('a', 600) + entry('a', 600));
    reader.start();
    reader.start();
    await sleep(150);
    equal(rate(reader), 10);
    const next = entry('b', 1200);
    append(file, next.slice(0, 40));
    await sleep(150);
    equal(rate(reader), 10);
    append(file, next.slice(40));
    await sleep(150);
    equal(rate(reader), 30);
}));

test('di un file grande legge la coda; se viene riscritto riparte', () => withReader(async (reader, dir) => {
    const file = `${dir}/p/s.jsonl`;
    append(file, `${entry('vecchio', 6000)}{"type":"user","x":"${'è'.repeat(1024 * 1024)}"}\n${entry('a', 600)}`);
    reader.start();
    await sleep(250);
    equal(rate(reader), 10);
    GLib.file_set_contents(file, entry('b', 600));
    await sleep(150);
    equal(rate(reader), 20);
}));

test('subagenti di Claude Code: attivi finché non chiudono il turno', () => withReader(async (reader, dir) => {
    append(`${dir}/p/s.jsonl`, entry('a', 1));
    append(`${dir}/p/s/subagents/agent-1.jsonl`, entry('b', 1));
    append(`${dir}/p/s/subagents/agent-2.jsonl`, entry('c', 1, 'end_turn'));
    reader.start();
    await sleep(150);
    equal(reader.snapshot().subagents, 1);
    append(`${dir}/p/s/subagents/agent-1.jsonl`, entry('d', 1, 'end_turn'));
    await sleep(150);
    equal(reader.snapshot().subagents, 0);
}));

test('ignora le sessioni di claude-mem e si azzera allo stop', () => withReader(async (reader, dir) => {
    append(`${dir}/x-claude-mem-observer-sessions/s.jsonl`, entry('a', 600));
    reader.start();
    await sleep(150);
    equal(rate(reader), null);
    append(`${dir}/p/s.jsonl`, entry('b', 600));
    await sleep(150);
    equal(rate(reader), 10);
    reader.stop();
    equal(reader.snapshot(), {tokens: null, subagents: 0});
    await sleep(100);
    equal(rate(reader), null);
}));

test('cartella assente', async () => {
    const reader = new TranscriptReader('/nonexistent', 40);
    reader.start();
    await sleep(100);
    equal(reader.snapshot(), {tokens: null, subagents: 0});
    reader.stop();
});

test('stop chiude subito la ricerca in corso', () => withReader(async reader => {
    reader.start();
    equal(reader.isSearching, true);
    reader.stop();
    equal(reader.isSearching, false);
}));
