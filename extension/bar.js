// La barra: aspetto, clic e trascinamento. Non sa nulla di Herdr né delle impostazioni.
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {isDrag} from './placement.js';

const HOVER_OPACITY = 90;

export const Bar = GObject.registerClass({
    Signals: {
        'activated': {},
        // Coordinate del puntatore e distanza tra il puntatore e il bordo sinistro della barra.
        'dragged': {param_types: [GObject.TYPE_DOUBLE, GObject.TYPE_DOUBLE, GObject.TYPE_DOUBLE]},
        'dropped': {},
    },
}, class HerdrHudBar extends St.BoxLayout {
    _init() {
        super._init({
            style_class: 'herdr-hud',
            reactive: true,
            track_hover: true,
            visible: false,
            accessible_name: 'Herdr HUD',
        });
        this._opacity = 55;
        this._press = null;
        this._grab = null;
        this.connect('notify::hover', () => this._updateBackground());
        this.connect('notify::mapped', () => {
            if (!this.mapped)
                this._endPress();
        });
        this.connect('destroy', () => this._endPress());
        this._updateBackground();
    }

    setBackgroundOpacity(percent) {
        this._opacity = percent;
        this._updateBackground();
    }

    /** `items` viene da model.indicators(); null significa che Herdr non risponde, e si mostra `unavailable`. */
    setItems(items, unavailable) {
        this.destroy_all_children();
        this._addLabel('Herdr', 'herdr-hud-title');
        if (items === null)
            this._addLabel(unavailable, 'herdr-hud-unavailable');
        else
            items.forEach(({key, text}) => this._addLabel(text, `herdr-hud-${key}`));
        this.accessible_name = this.get_children().map(label => label.text).join(', ');
    }

    /** Larghezza del contenuto. St applica i font solo a stile letto: senza, a barra nascosta è sbagliata. */
    naturalWidth() {
        this.ensure_style();
        this.get_children().forEach(label => label.ensure_style());
        this.set_width(-1);
        this.queue_relayout();    // a barra nascosta la larghezza resterebbe quella del testo precedente
        return this.get_preferred_width(-1)[1];
    }

    _addLabel(text, styleClass) {
        this.add_child(new St.Label({
            text,
            style_class: styleClass,
            y_align: Clutter.ActorAlign.CENTER,
        }));
    }

    _updateBackground() {
        const percent = this.hover ? Math.max(this._opacity, HOVER_OPACITY) : this._opacity;
        this.set_style(`background-color: rgba(18, 18, 22, ${percent / 100});`);
    }

    vfunc_button_press_event(event) {
        if (event.get_button() !== Clutter.BUTTON_PRIMARY || this._press)
            return Clutter.EVENT_PROPAGATE;
        const [x, y] = event.get_coords();
        this._press = {x, y, offset: x - this.x, dragging: false};
        this._grab = global.stage.grab(this);
        return Clutter.EVENT_STOP;
    }

    vfunc_motion_event(event) {
        if (!this._press)
            return Clutter.EVENT_PROPAGATE;
        const [x, y] = event.get_coords();
        if (!this._press.dragging && isDrag(x - this._press.x, y - this._press.y))
            this._press = {...this._press, dragging: true};
        if (this._press.dragging)
            this.emit('dragged', x, y, this._press.offset);
        return Clutter.EVENT_STOP;
    }

    vfunc_button_release_event(event) {
        if (event.get_button() !== Clutter.BUTTON_PRIMARY || !this._press)
            return Clutter.EVENT_PROPAGATE;
        const {dragging} = this._press;
        this._endPress();
        this.emit(dragging ? 'dropped' : 'activated');
        return Clutter.EVENT_STOP;
    }

    _endPress() {
        this._press = null;
        this._grab?.dismiss();
        this._grab = null;
    }
});
