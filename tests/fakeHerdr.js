// Socket finto: risponde a ogni connessione secondo `mode`.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export class FakeHerdr {
    constructor(reply, dir = GLib.dir_make_tmp('herdr-hud-XXXXXX')) {
        this.reply = reply;       // testo da inviare, oppure null per non rispondere
        this.requests = [];
        this.connections = 0;
        this.dir = dir;
        this.path = GLib.build_filenamev([this.dir, 'herdr-app.sock']);
        this._open = [];
        this._service = new Gio.SocketService();
        this._service.add_address(Gio.UnixSocketAddress.new(this.path),
            Gio.SocketType.STREAM, Gio.SocketProtocol.DEFAULT, null);
        this._service.connect('incoming', (_service, connection) => {
            this._serve(connection);
            return true;
        });
        this._service.start();
    }

    _serve(connection) {
        this.connections += 1;
        this._open.push(connection);
        const input = new Gio.DataInputStream({base_stream: connection.get_input_stream()});
        input.read_line_async(GLib.PRIORITY_DEFAULT, null, (stream, result) => {
            const [line] = stream.read_line_finish_utf8(result);
            this.requests.push(line);
            if (this.reply === null)
                return;
            if (this.reply !== '')
                connection.get_output_stream().write_all(this.reply, null);
            connection.close(null);
        });
    }

    stop() {
        this._service.stop();
        this._service.close();
        this._open.forEach(connection => connection.close(null));
        GLib.unlink(this.path);
        GLib.rmdir(this.dir);
    }
}
