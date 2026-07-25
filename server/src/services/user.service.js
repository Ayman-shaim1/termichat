// Keeps track of all connected sockets/users on the server.

let nextId = 1;

class UserService {
  constructor() {
    // id -> { id, nick, socket, room, authenticated, ip }
    this.users = new Map();
  }

  addUser(socket) {
    const id = nextId++;
    const user = {
      id,
      nick: `user_${id}`,
      socket,
      room: null,
      authenticated: false,
      ip: socket.remoteAddress,
    };
    this.users.set(id, user);
    console.log(`[USER] New connection #${id} (${user.ip}:${socket.remotePort})`);
    return user;
  }

  removeUser(id) {
    const user = this.users.get(id);
    this.users.delete(id);
    if (user) console.log(`[USER] Removed #${id} (${user.nick})`);
    return user;
  }

  getUser(id) {
    return this.users.get(id);
  }

  findByNick(nick) {
    for (const user of this.users.values()) {
      if (user.nick.toLowerCase() === nick.toLowerCase()) return user;
    }
    return null;
  }

  isNickTaken(nick, excludeId) {
    const existing = this.findByNick(nick);
    return existing && existing.id !== excludeId;
  }

  setNick(id, nick) {
    const user = this.users.get(id);
    if (user) user.nick = nick;
    return user;
  }

  allUsers() {
    return Array.from(this.users.values());
  }

  allNicks() {
    return this.allUsers()
      .filter((u) => u.authenticated)
      .map((u) => u.nick);
  }

  usersInRoom(room) {
    return this.allUsers().filter((u) => u.room === room);
  }
}

export default UserService;
