// Mirrors client/src/protocol.js. Keep the two in sync by hand — separate
// npm projects, no shared package between them (see docs/protocol.md).

export const MessageTypes = {
  // Client → Server
  LOGIN: "login",
  JOIN: "join",
  MSG: "msg",
  PRIVATE_MSG: "private_msg",
  NICK: "nick",
  WHO: "who",
  ROOMS: "rooms",
  QUIT: "quit",

  // Server → Client
  LOGIN_OK: "login_ok",
  LOGIN_ERROR: "login_error",
  SYSTEM: "system",
  ROOM_CHANGED: "room_changed",
  USER_JOINED: "user_joined",
  USER_LEFT: "user_left",
  ROOM_USERS: "room_users",
  MESSAGE: "message",
  PRIVATE_MESSAGE: "private_message",
  USERS_LIST: "users_list",
  ROOMS_LIST: "rooms_list",
  ERROR: "error",
};

export const formatMessage = (type, data) => {
  return JSON.stringify({ type, ...data }) + "\n";
};

export const parseMessage = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
};
