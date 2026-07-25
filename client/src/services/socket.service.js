import net from "net";
import { parseMessage, formatMessage } from "../protocol.js";

class SocketService {
  constructor(host, port) {
    this.host = host;
    this.port = port;
    this.socket = null;
    this.buffer = "";

    this.connectCallback = null;
    this.messageCallback = null;
    this.errorCallback = null;
  }

  connect() {
    this.socket = net.createConnection(this.port, this.host);

    this.socket.on("connect", () => {
      if (this.connectCallback) this.connectCallback();
    });

    this.socket.on("data", (data) => {
      this.buffer += data.toString();
      const lines = this.buffer.split("\n");
      this.buffer = lines.pop(); // Garde la dernière ligne incomplète

      for (const line of lines) {
        if (line.trim()) {
          const msg = parseMessage(line);
          if (msg && this.messageCallback) {
            this.messageCallback(msg);
          }
        }
      }
    });

    this.socket.on("error", (err) => {
      if (this.errorCallback) this.errorCallback(err);
    });

    this.socket.on("end", () => {});
  }

  send(cmd, data) {
    const msg = formatMessage(cmd, data);
    this.socket.write(msg);
  }

  onConnect(callback) {
    this.connectCallback = callback;
  }

  onMessage(callback) {
    this.messageCallback = callback;
  }

  onError(callback) {
    this.errorCallback = callback;
  }

  close() {
    if (this.socket) {
      this.socket.destroy();
    }
  }
}

export default SocketService;
