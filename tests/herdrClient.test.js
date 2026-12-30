import {HerdrClient, HerdrPoller, socketPath} from '../extension/herdrClient.js';
import {FakeHerdr} from './fakeHerdr.js';
import {equal, rejects, sleep, test} from './harness.js';

const REPLY = `${JSON.stringify({spaces: [{tabs: [{terminals: [{status: 'blocked'}]}]}]})}\n`;

async function withFake(reply, fn) {
    const fake = new FakeHerdr(reply);
    try {
        await fn(fake);
    } finally {
        fake.stop();
    }
}

test('percorso del socket, con e senza HERDR_APP_HOME', () => {
    equal(socketPath('/x', null), '/x/herdr-app/herdr-app.sock');
    equal(socketPath('/x', '/y'), '/y/herdr-app.sock');
});

test('invia {"ls": true} e restituisce i conteggi', () => withFake(REPLY, async fake => {
    const summary = await new HerdrClient(fake.path).fetch();
    equal(summary.blocked, 1);
    equal(fake.requests, ['{"ls": true}']);
}));

test('JSON non valido', () => withFake('non json\n', fake =>
    rejects(new HerdrClient(fake.path).fetch())));

test('connessione chiusa senza risposta', () => withFake('', fake =>
    rejects(new HerdrClient(fake.path).fetch())));

test('socket assente', () =>
    rejects(new HerdrClient('/nonexistent/herdr.sock').fetch()));

test('timeout se Herdr non risponde', () => withFake(null, async fake => {
    const start = Date.now();
    await rejects(new HerdrClient(fake.path, 100).fetch(), /timeout/);
    equal(Date.now() - start < 900, true, 'durata');
}));

test('cancel interrompe la richiesta', () => withFake(null, async fake => {
    const client = new HerdrClient(fake.path, 5000);
    const pending = client.fetch();
    client.cancel();
    await rejects(pending);
}));

test('il poller legge subito e poi a intervalli', () => withFake(REPLY, async fake => {
    const seen = [];
    const poller = new HerdrPoller(new HerdrClient(fake.path), s => seen.push(s), 50);
    poller.start();
    poller.start();
    await sleep(180);
    poller.stop();
    const count = seen.length;
    equal(count >= 2 && count <= 5, true, `letture ${count}`);
    equal(seen[0].agents, 1);
    await sleep(120);
    equal(seen.length, count, 'dopo stop');
}));

test('il poller non sovrappone richieste e segnala null', () => withFake(null, async fake => {
    const seen = [];
    const poller = new HerdrPoller(new HerdrClient(fake.path, 150), s => seen.push(s), 20);
    poller.start();
    await sleep(100);
    equal(fake.connections, 1, 'connessioni');
    await sleep(100);
    equal(seen[0], null);
    poller.stop();
}));

test('stop durante una lettura non chiama più il callback', () => withFake(null, async fake => {
    const seen = [];
    const poller = new HerdrPoller(new HerdrClient(fake.path, 500), s => seen.push(s), 1000);
    poller.start();
    await sleep(30);
    poller.stop();
    await sleep(60);
    equal(seen, []);
}));

test('riavvio immediato: una sola lettura valida', () => withFake(REPLY, async fake => {
    const seen = [];
    const poller = new HerdrPoller(new HerdrClient(fake.path), s => seen.push(s), 1000);
    poller.start();
    poller.stop();
    poller.start();
    await sleep(100);
    poller.stop();
    equal(seen.map(s => s?.agents), [1]);
}));

test('cancel rimuove subito il timeout, senza aspettare la fine della richiesta', () => withFake(null, async fake => {
    const client = new HerdrClient(fake.path, 5000);
    const first = client.fetch();
    equal(client.isWaiting, true);
    client.cancel();
    equal(client.isWaiting, false, 'dopo cancel');
    // La richiesta annullata, finendo, non deve togliere il timeout di quella nuova.
    const second = client.fetch();
    await rejects(first);
    equal(client.isWaiting, true, 'seconda richiesta');
    client.cancel();
    await rejects(second);
}));
