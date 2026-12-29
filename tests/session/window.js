// Finestra finta: gjs -m window.js <classe> <colore>
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';

const [wmClass, color] = ARGV;
GLib.set_prgname(wmClass);
Gtk.init();
const css = new Gtk.CssProvider();
css.load_from_string(`window { background: ${color}; }`);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), css, 800);
const window = new Gtk.Window({title: wmClass, default_width: 700, default_height: 450});
const loop = new GLib.MainLoop(null, false);
window.connect('close-request', () => loop.quit());
window.present();
loop.run();
