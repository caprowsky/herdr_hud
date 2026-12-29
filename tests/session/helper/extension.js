// Solo per la sessione di prova: permette allo scenario di usare org.gnome.Shell.Eval.
export default class Helper {
    enable() {
        global.context.unsafe_mode = true;
    }

    disable() {
        global.context.unsafe_mode = false;
    }
}
