import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Hud} from './hud.js';

export default class HerdrHudExtension extends Extension {
    enable() {
        this._hud = new Hud(this.getSettings());
    }

    disable() {
        this._hud?.destroy();
        this._hud = null;
    }
}
