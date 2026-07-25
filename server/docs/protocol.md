# protocol.js

Newline-delimited JSON wire format. **Mirrors `client/src/protocol.js` by hand** — the two projects are separate npm packages with no shared dependency, so keep them in sync manually when adding message types.

## `MessageTypes`

Client → Server: `LOGIN`, `JOIN`, `MSG`, `PRIVATE_MSG`, `NICK`, `WHO`, `ROOMS`, `QUIT`

Server → Client: `LOGIN_OK`, `LOGIN_ERROR`, `SYSTEM`, `ROOM_CHANGED`, `USER_JOINED`, `USER_LEFT`, `ROOM_USERS`, `MESSAGE`, `PRIVATE_MESSAGE`, `USERS_LIST`, `ROOMS_LIST`, `ERROR`

(There used to be a `SERVER_INFO` message sent once on connect, carrying the server's own start time, meant to drive a "server uptime" display on the client. Removed — the client's uptime is per logged-in-user session, not server-wide, so it needs nothing from the server. See `client/docs/ui/terminal.md`'s "Uptime" section.)

### `ROOM_USERS` (`room_users`)

`{ room, users: [nick, ...] }` — pushed automatically (not requested) to every member of `room` whenever its membership changes: someone joins, leaves, disconnects, or renames while inside it. Distinct from `USERS_LIST` (`/who`), which is the full server-wide authenticated-user list and only sent on request. See `docs/index.md`'s "Live room presence" section for exactly when this fires.

## `formatMessage(type, data)` / `parseMessage(line)`

Same as the client: serialize `{ type, ...data } + "\n"`; parse a line back to an object, returning `null` on invalid JSON.
