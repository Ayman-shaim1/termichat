# protocol.js

Shared wire format between client and server: newline-delimited JSON. **Mirrored by hand** in `server/src/protocol.js` — the two are separate npm projects, so keep both in sync when adding message types.

## Exports

- `MessageTypes` — object of string constants for every message `type`, split into client→server (`LOGIN`, `JOIN`, `MSG`, `PRIVATE_MSG`, `NICK`, `WHO`, `ROOMS`, `QUIT`) and server→client (`LOGIN_OK`, `LOGIN_ERROR`, `SYSTEM`, `ROOM_CHANGED`, `USER_JOINED`, `USER_LEFT`, `ROOM_USERS`, `MESSAGE`, `PRIVATE_MESSAGE`, `USERS_LIST`, `ROOMS_LIST`, `ERROR`).
- `ROOM_USERS` (`{ room, users: [nick, ...] }`) is pushed by the server automatically whenever room membership changes — not requested by the client. `index.js` routes it straight to `ui.setUsers(...)`, which is what keeps the sidebar live. See `server/docs/protocol.md` for exactly when it fires.
- There used to be a `SERVER_INFO` message (server start time, sent once on connect) meant to drive the sidebar's uptime display. Removed — uptime is per logged-in-user session, not server-wide, so it doesn't need anything from the server; see `ui/terminal.md`'s "Uptime" section.
- `formatMessage(type, data)` — serializes `{ type, ...data }` to a single JSON line terminated with `\n`, ready to write to a socket.
- `parseMessage(line)` — parses one line of input back into an object; returns `null` on invalid JSON instead of throwing.

## Usage

```js
socket.write(formatMessage(MessageTypes.MSG, { text: 'hi' }));

const msg = parseMessage(line); // { type: 'msg', text: 'hi' }
```

Used by [services/socket.service.md](services/socket.service.md) to talk to the TermiChat server (`../../server/docs/protocol.md`). The room a `msg` lands in is whatever room the server has the sender in — the client doesn't need to (and shouldn't) send `room` on a plain message.
