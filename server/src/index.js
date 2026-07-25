import net from "net";
import { MessageTypes, formatMessage, parseMessage } from "./protocol.js";
import UserService from "./services/user.service.js";
import RoomService from "./services/room.service.js";
import AuthService from "./services/auth.service.js";
import { logLoginAttempt } from "./services/log.service.js";

const PORT = parseInt(process.env.PORT, 10) || 4000;
const DEFAULT_ROOMS = ["#general", "#random", "#dev", "#help"];

const userService = new UserService();
const roomService = new RoomService();
const authService = new AuthService();
for (const room of DEFAULT_ROOMS) roomService.ensureRoom(room);

function sendTo(user, type, data = {}) {
  if (!user || !user.socket.writable) return;
  user.socket.write(formatMessage(type, data));
}

function broadcastToRoom(room, type, data = {}, excludeId = null) {
  for (const user of userService.usersInRoom(room)) {
    if (user.id === excludeId) continue;
    sendTo(user, type, data);
  }
}

function timestamp() {
  return new Date().toTimeString().slice(0, 8);
}

// Pushes the current member list of a room to every member of that room
// (not just the user who triggered the change). Called on join/leave/nick
// so every client's sidebar stays live without polling /who.
function broadcastRoomUsers(room) {
  if (!room) return;
  const users = userService.usersInRoom(room).map((u) => u.nick);
  broadcastToRoom(room, MessageTypes.ROOM_USERS, { room, users });
}

// ── Auth ──
function handleLogin(user, args) {
  if (user.authenticated) {
    sendTo(user, MessageTypes.ERROR, { text: "Already logged in" });
    return;
  }

  const username = (args.username || "").trim();
  const password = args.password || "";

  if (!username || !password) {
    sendTo(user, MessageTypes.LOGIN_ERROR, { text: "Username and password are required" });
    return;
  }

  const valid = authService.verify(username, password);
  logLoginAttempt({ ip: user.ip, username, success: valid });

  if (!valid) {
    console.log(`[AUTH] Failed login for "${username}" from ${user.ip}`);
    sendTo(user, MessageTypes.LOGIN_ERROR, { text: "Invalid username or password" });
    return;
  }

  if (userService.isNickTaken(username, user.id)) {
    sendTo(user, MessageTypes.LOGIN_ERROR, { text: `"${username}" is already logged in` });
    return;
  }

  user.authenticated = true;
  userService.setNick(user.id, username);

  console.log(`[AUTH] ${username} logged in from ${user.ip} (#${user.id})`);
  sendTo(user, MessageTypes.LOGIN_OK, { username });
  sendTo(user, MessageTypes.SYSTEM, { text: `Welcome to TermiChat, ${username}!` });
}

// ── Chat commands (require auth) ──
function handleJoin(user, args) {
  const room = (args.room || "").trim();
  if (!room) {
    sendTo(user, MessageTypes.ERROR, { text: "Usage: /join <room>" });
    return;
  }

  const previousRoom = user.room;
  if (previousRoom === room) {
    sendTo(user, MessageTypes.SYSTEM, { text: `Already in ${room}` });
    return;
  }

  if (previousRoom) {
    broadcastToRoom(previousRoom, MessageTypes.USER_LEFT, { user: user.nick, room: previousRoom }, user.id);
  }

  roomService.ensureRoom(room);
  user.room = room;

  console.log(`[SERVER] ${user.nick} (#${user.id}) joined ${room}`);

  sendTo(user, MessageTypes.ROOM_CHANGED, { room });

  for (const msg of roomService.history(room)) {
    sendTo(user, MessageTypes.MESSAGE, msg);
  }

  broadcastToRoom(room, MessageTypes.USER_JOINED, { user: user.nick, room }, user.id);
  broadcastRoomUsers(previousRoom);
  broadcastRoomUsers(room);
}

function handleMsg(user, args) {
  if (!user.room) {
    sendTo(user, MessageTypes.ERROR, { text: "Join a room first with /join <room>" });
    return;
  }

  const text = (args.text || "").toString();
  if (!text.trim()) return;

  const message = { user: user.nick, text, time: timestamp(), room: user.room };
  roomService.addMessage(user.room, message);

  console.log(`[SERVER] [${user.room}] ${user.nick}: ${text}`);
  broadcastToRoom(user.room, MessageTypes.MESSAGE, message);
}

function handlePrivateMsg(user, args) {
  const target = userService.findByNick(args.user || "");
  if (!target || !target.authenticated) {
    sendTo(user, MessageTypes.ERROR, { text: `User "${args.user}" not found` });
    return;
  }

  const text = (args.text || "").toString();
  if (!text.trim()) {
    sendTo(user, MessageTypes.ERROR, { text: "Usage: /msg <user> <message>" });
    return;
  }

  const payload = { from: user.nick, to: target.nick, text, time: timestamp() };
  console.log(`[SERVER] [pm] ${user.nick} -> ${target.nick}: ${text}`);

  sendTo(target, MessageTypes.PRIVATE_MESSAGE, payload);
  sendTo(user, MessageTypes.PRIVATE_MESSAGE, payload);
}

function handleWho(user) {
  sendTo(user, MessageTypes.USERS_LIST, { users: userService.allNicks() });
}

function handleRooms(user) {
  sendTo(user, MessageTypes.ROOMS_LIST, { rooms: roomService.listRooms() });
}

function handleNick(user, args) {
  const nick = (args.nick || "").trim();
  if (!nick) {
    sendTo(user, MessageTypes.ERROR, { text: "Usage: /nick <name>" });
    return;
  }
  if (userService.isNickTaken(nick, user.id)) {
    sendTo(user, MessageTypes.ERROR, { text: `Nick "${nick}" is already taken` });
    return;
  }

  const oldNick = user.nick;
  userService.setNick(user.id, nick);
  console.log(`[SERVER] ${oldNick} renamed to ${nick}`);

  sendTo(user, MessageTypes.SYSTEM, { text: `You are now known as ${nick}` });
  if (user.room) {
    broadcastToRoom(user.room, MessageTypes.SYSTEM, { text: `${oldNick} is now known as ${nick}` }, user.id);
    broadcastRoomUsers(user.room);
  }
}

function handleQuit(user) {
  user.socket.end();
}

function handleLine(user, line) {
  const msg = parseMessage(line);
  if (!msg || !msg.type) {
    sendTo(user, MessageTypes.ERROR, { text: "Invalid message" });
    return;
  }

  if (msg.type === MessageTypes.LOGIN) {
    return handleLogin(user, msg);
  }

  if (!user.authenticated) {
    sendTo(user, MessageTypes.ERROR, { text: "Please log in first" });
    return;
  }

  console.log(`[SERVER] <- #${user.id} (${user.nick}) ${msg.type}`);

  switch (msg.type) {
    case MessageTypes.JOIN:
      return handleJoin(user, msg);
    case MessageTypes.MSG:
      return handleMsg(user, msg);
    case MessageTypes.PRIVATE_MSG:
      return handlePrivateMsg(user, msg);
    case MessageTypes.WHO:
      return handleWho(user);
    case MessageTypes.ROOMS:
      return handleRooms(user);
    case MessageTypes.NICK:
      return handleNick(user, msg);
    case MessageTypes.QUIT:
      return handleQuit(user);
    default:
      sendTo(user, MessageTypes.ERROR, { text: `Unknown command: ${msg.type}` });
  }
}

const server = net.createServer((socket) => {
  const user = userService.addUser(socket);
  let buffer = "";

  sendTo(user, MessageTypes.SYSTEM, { text: "Connected. Please /login <username> <password>." });

  socket.on("data", (data) => {
    buffer += data.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop();

    for (const line of lines) {
      if (line.trim()) handleLine(user, line);
    }
  });

  socket.on("error", (err) => {
    console.error(`[SERVER] Socket error #${user.id}:`, err.message);
  });

  socket.on("close", () => {
    const room = user.room;
    userService.removeUser(user.id);
    if (room) {
      broadcastToRoom(room, MessageTypes.USER_LEFT, { user: user.nick, room }, user.id);
      broadcastRoomUsers(room);
    }
    console.log(`[SERVER] ${user.nick} (#${user.id}) disconnected`);
  });
});

server.listen(PORT, () => {
  console.log(`[SERVER] TermiChat server listening on port ${PORT}`);
});
