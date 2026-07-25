// Manages chat rooms and their in-memory message history.

const MAX_HISTORY = 50;

class RoomService {
  constructor() {
    // name -> { name, messages: [] }
    this.rooms = new Map();
  }

  ensureRoom(name) {
    let room = this.rooms.get(name);
    if (!room) {
      room = { name, messages: [] };
      this.rooms.set(name, room);
      console.log(`[ROOM] Created room "${name}"`);
    }
    return room;
  }

  roomExists(name) {
    return this.rooms.has(name);
  }

  addMessage(name, message) {
    const room = this.ensureRoom(name);
    room.messages.push(message);
    if (room.messages.length > MAX_HISTORY) room.messages.shift();
    return message;
  }

  history(name) {
    const room = this.rooms.get(name);
    return room ? room.messages : [];
  }

  listRooms() {
    return Array.from(this.rooms.keys());
  }
}

export default RoomService;
