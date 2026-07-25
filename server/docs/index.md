# index.js

TCP server entry point. Listens on `PORT` (env var, default `4000`).

## Connection lifecycle

1. A socket connects → `userService.addUser(socket)` creates an unauthenticated user record (`{ id, nick: "user_<id>", room: null, authenticated: false, ip }`) and a `system` "please log in" message is sent.
2. Every line the client sends is parsed as JSON (newline-delimited, see [protocol.md](protocol.md)).
3. **Until `user.authenticated` is true, only `login` is accepted** — anything else gets an `error` "Please log in first". See `handleLogin` and [services/auth.service.md](services/auth.service.md).
4. Once authenticated, the nick is set to the username and the full command set is available: `join`, `msg`, `private_msg`, `who`, `rooms`, `nick`, `quit`.
5. On socket `close`, the user is removed and, if they were in a room, the room is notified with `user_left`.

## Command handlers

| type | handler | notes |
|---|---|---|
| `login` | `handleLogin` | verifies via `AuthService`, logs the attempt via `logLoginAttempt`, rejects if the username is already logged in elsewhere |
| `join` | `handleJoin` | leaves the previous room (if any), creates the room on demand, replays up to 50 history messages, broadcasts `user_joined`, then pushes a fresh `room_users` list to both the old and new room |
| `msg` | `handleMsg` | requires `user.room` to be set; broadcasts `message` to the room and appends to history |
| `private_msg` | `handlePrivateMsg` | looks up the target by nick, echoes the `private_message` to both sender and recipient |
| `who` | `handleWho` | returns nicks of all **authenticated** users, not just connected sockets |
| `rooms` | `handleRooms` | returns all room names that have been created |
| `nick` | `handleNick` | renames post-login; separate from the username set at login; also re-broadcasts `room_users` if the renamed user is in a room, so the sidebar shows the new name immediately |
| `quit` | `handleQuit` | ends the socket, triggering the `close` handler above |

## Live room presence: `broadcastRoomUsers(room)`

A small helper, not tied to a specific command: given a room name, it reads `userService.usersInRoom(room)` and pushes a `room_users` message (`{ room, users: [nick, ...] }`) to **every member currently in that room**. Called after:

- `handleJoin` — once for the room being left (if any) and once for the room being entered, so both sidebars update.
- `handleNick` — if the renamed user is in a room.
- the socket `close` handler — after `userService.removeUser(id)` runs, so the disconnecting user is already excluded from the list sent to the remaining members.

This is what keeps each client's "ONLINE" sidebar live without polling `/who` — see `client/docs/ui/terminal.md`. `/who` (the `users_list` message) is unchanged and still returns every authenticated user server-wide, not just the caller's room; `room_users` is the room-scoped version.

## Default rooms

`DEFAULT_ROOMS = ["#general", "#random", "#dev", "#help"]` are pre-created via `roomService.ensureRoom(...)` at startup, so `/rooms` and `/join` always have more than one option immediately — rooms beyond these four are still created on demand the same way, by anyone `/join`ing a name that doesn't exist yet.

## Design notes

- The server trusts its own `user.room` / `user.nick` state rather than trusting fields the client sends back (e.g. a `msg` doesn't need a `room` field — the server broadcasts to whatever room the sender is actually in).
- This is a headless process (no blessed/TUI), so `console.log` is safe and used freely for `[SERVER]`/`[AUTH]`/`[ROOM]`/`[USER]` debug output — unlike the client, which must never write to stdout while its screen is mounted.
