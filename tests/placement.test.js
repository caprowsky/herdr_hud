import {chooseMonitor, fractionFor, isDrag, monitorAt, place} from '../extension/placement.js';
import {equal, test} from './harness.js';

const area = {x: 1920, y: 438, width: 2560, height: 1568};
const rects = [{x: 0, y: 0, width: 1920, height: 1080}, {x: 1920, y: 406, width: 2560, height: 1600}];

test('al centro, attaccata all\'area libera', () => {
    equal(place({area, width: 400, fraction: 0.5}), {x: 3000, y: 438, width: 400});
});

test('agli estremi non supera il bordo', () => {
    equal(place({area, width: 400, fraction: 0}).x, 1920);
    equal(place({area, width: 400, fraction: 1}).x, 4080);
    equal(place({area, width: 400, fraction: 7}).x, 4080);
    equal(place({area, width: 400, fraction: NaN}).x, 3000);
});

test('più larga del monitor: si riduce all\'area libera', () => {
    equal(place({area, width: 9000, fraction: 0.7}), {x: 1920, y: 438, width: 2560});
});

test('a tutta larghezza', () => {
    equal(place({area, width: 400, fraction: 0.2, full: true}), {x: 1920, y: 438, width: 2560});
});

test('la frazione salvata riporta alla stessa posizione', () => {
    const fraction = fractionFor({area, width: 400, x: 2137});
    equal(place({area, width: 400, fraction}).x, 2137);
});

test('risoluzione cambiata: resta dentro e in proporzione', () => {
    const fraction = fractionFor({area, width: 400, x: 4080});
    equal(place({area: {x: 0, y: 32, width: 1280, height: 688}, width: 400, fraction}).x, 880);
});

test('frazione limitata tra 0 e 1, e centro se non c\'è spazio', () => {
    equal(fractionFor({area, width: 400, x: 0}), 0);
    equal(fractionFor({area, width: 400, x: 9999}), 1);
    equal(fractionFor({area, width: 2560, x: 1920}), 0.5);
});

test('monitor salvato, scollegato o mai scelto', () => {
    equal(chooseMonitor({connectors: ['eDP-1', 'HDMI-1'], saved: 'HDMI-1', primary: 0}), 1);
    equal(chooseMonitor({connectors: ['eDP-1'], saved: 'HDMI-1', primary: 0}), 0);
    equal(chooseMonitor({connectors: ['eDP-1', 'HDMI-1'], saved: '', primary: 1}), 1);
});

test('monitor sotto il puntatore', () => {
    equal(monitorAt(rects, 100, 100), 0);
    equal(monitorAt(rects, 1920, 500), 1);
    equal(monitorAt(rects, 2500, 10), -1, 'zona morta');
});

test('il trascinamento parte dopo 8 px', () => {
    equal(isDrag(5, 5), false);
    equal(isDrag(8, 0), false);
    equal(isDrag(-9, 0), true);
    equal(isDrag(7, 7), true);
});
