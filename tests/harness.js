// Mini harness per gjs: registra i test, li esegue in ordine, riassume l'esito.
import GLib from 'gi://GLib';
import System from 'system';

const tests = [];

export function test(name, fn) {
    tests.push({name, fn});
}

export function equal(actual, expected, message = '') {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e)
        throw new Error(`${message} atteso ${e}, ottenuto ${a}`.trim());
}

export function throws(fn, message = '') {
    try {
        fn();
    } catch {
        return;
    }
    throw new Error(`${message} doveva fallire`.trim());
}

export async function rejects(promise, pattern) {
    try {
        await promise;
    } catch (error) {
        if (pattern && !pattern.test(String(error)))
            throw new Error(`errore inatteso: ${error}`);
        return;
    }
    throw new Error('la promessa doveva fallire');
}

export function sleep(ms) {
    return new Promise(resolve => {
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            resolve();
            return GLib.SOURCE_REMOVE;
        });
    });
}

export async function run() {
    let failed = 0;
    for (const {name, fn} of tests) {
        try {
            await fn();
            print(`ok    ${name}`);
        } catch (error) {
            failed += 1;
            print(`FAIL  ${name}\n      ${error.message}\n${error.stack}`);
        }
    }
    print(`\n${tests.length - failed}/${tests.length} test superati`);
    if (failed > 0)
        System.exit(1);
}
