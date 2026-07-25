#!/usr/bin/env node
import TerminalUI from "./ui/terminal.js";
import LoginForm from "./ui/login.js";
import SocketService from "./services/socket.service.js";
import { MessageTypes } from "./protocol.js";
import { logLoginAttempt } from "./services/log.service.js";

const PORT = parseInt(process.env.PORT, 10) || 4000;

function startChat({ ip, username, socket }) {
  const ui = new TerminalUI();
  ui.setCurrentUser(username);
  ui.addSystem(`connected to ${ip}:${PORT} as ${username}`);

  socket.onMessage((msg) => {
    switch (msg.type) {
      case MessageTypes.MESSAGE:
        ui.addMessage(msg.user, msg.text);
        break;
      case MessageTypes.PRIVATE_MESSAGE: {
        const label = msg.from === username ? `-> ${msg.to}` : `<- ${msg.from}`;
        ui.addMessage(`pm ${label}`, msg.text);
        break;
      }
      case MessageTypes.SYSTEM:
        ui.addSystem(msg.text);
        break;
      case MessageTypes.ERROR:
        ui.addError(msg.text);
        break;
      case MessageTypes.ROOM_CHANGED:
        ui.setCurrentRoom(msg.room);
        break;
      case MessageTypes.USER_JOINED:
        ui.addSystem(`${msg.user} joined ${msg.room}`);
        break;
      case MessageTypes.USER_LEFT:
        ui.addSystem(`${msg.user} left ${msg.room}`);
        break;
      case MessageTypes.ROOM_USERS:
        ui.setUsers(msg.users.map((nick) => ({ nick, status: "online" })));
        break;
      case MessageTypes.USERS_LIST:
        ui.addSystem(`online (all rooms): ${msg.users.join(", ")}`);
        break;
      case MessageTypes.ROOMS_LIST:
        ui.addSystem(`rooms: ${msg.rooms.join(", ")}`);
        break;
    }
  });

  socket.onError((err) => {
    ui.addError(`Connection error: ${err.message}`);
  });

  ui.onCommand((input) => {
    if (input === "/quit") {
      socket.send(MessageTypes.QUIT, {});
      socket.close();
      process.exit(0);
    } else if (input.startsWith("/join ")) {
      socket.send(MessageTypes.JOIN, { room: input.split(" ")[1] });
    } else if (input.startsWith("/msg ")) {
      const [, user, ...rest] = input.split(" ");
      socket.send(MessageTypes.PRIVATE_MSG, { user, text: rest.join(" ") });
    } else if (input === "/who") {
      socket.send(MessageTypes.WHO, {});
    } else if (input === "/rooms") {
      socket.send(MessageTypes.ROOMS, {});
    } else if (input.startsWith("/nick ")) {
      socket.send(MessageTypes.NICK, { nick: input.split(" ")[1] });
    } else if (input === "/clear") {
      ui.clearMessages();
    } else if (input === "/help") {
      ui.addSystem(
        "/join <room>  /msg <user> <text>  /who  /rooms  /nick <name>  /clear  /help  /quit",
      );
    } else if (input.startsWith("/")) {
      ui.addError(`Unknown command: ${input}`);
    } else {
      socket.send(MessageTypes.MSG, { text: input });
    }
  });

  ui.onQuit(() => {
    socket.send(MessageTypes.QUIT, {});
    socket.close();
    process.exit(0);
  });

  ui.render();
}

const login = new LoginForm();

login.onSubmit(({ ip, username, password }) => {
  const socket = new SocketService(ip, PORT);

  socket.onConnect(() => {
    socket.send(MessageTypes.LOGIN, { username, password });
  });

  socket.onError((err) => {
    login.retry(`Connection failed: ${err.message}`);
  });

  socket.onMessage((msg) => {
    if (msg.type === MessageTypes.LOGIN_OK) {
      logLoginAttempt({ ip, username });
      login.destroy();
      startChat({ ip, username, socket });
    } else if (msg.type === MessageTypes.LOGIN_ERROR) {
      login.retry(msg.text);
    }
    // Any other message before login completes is ignored.
  });

  socket.connect();
});

login.onCancel(() => {
  login.destroy();
  process.exit(0);
});
