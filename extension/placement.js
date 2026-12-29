// Calcolo della posizione della barra. Nessuna dipendenza da GNOME.
// La posizione è una frazione dello spazio libero: 0 = bordo sinistro, 0,5 = centro, 1 = bordo destro.

export const DRAG_THRESHOLD = 8;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Posizione della barra nell'area libera del monitor, cioè quella che il pannello non occupa. */
export function place({area, width, fraction, full = false}) {
    const actual = full ? area.width : Math.min(width, area.width);
    const wanted = Number.isFinite(fraction) ? clamp(fraction, 0, 1) : 0.5;
    return {
        x: Math.round(area.x + (area.width - actual) * wanted),
        y: area.y,
        width: actual,
    };
}

export function fractionFor({area, width, x}) {
    const free = area.width - width;
    return free > 0 ? clamp((x - area.x) / free, 0, 1) : 0.5;
}

/** Indice del monitor salvato, oppure di quello principale se non è collegato. */
export function chooseMonitor({connectors, saved, primary}) {
    const index = saved ? connectors.indexOf(saved) : -1;
    return index >= 0 ? index : primary;
}

export function monitorAt(rects, x, y) {
    return rects.findIndex(r => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
}

export function isDrag(dx, dy) {
    return Math.hypot(dx, dy) > DRAG_THRESHOLD;
}
