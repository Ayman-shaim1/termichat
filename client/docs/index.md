# index.js

Entry point of the TermiChat client. Boots the login screen, connects to the server, and hands off to the chat UI once authenticated.

## Flow

1. Creates a `LoginForm` ([ui/login.md](ui/login.md)).
2. On `submit({ ip, username, password })`, opens a `SocketService(ip, PORT)` ([services/socket.service.md](services/socket.service.md)) and, once connected, sends a `login` message.
3. Waits for the server's response:
   - `login_ok` → logs the attempt locally via `logLoginAttempt` ([services/log.service.md](services/log.service.md)), destroys the login screen, calls `startChat({ ip, username, socket })`.
   - `login_error` → calls `login.retry(text)`, which shows the error and re-opens the password field.
   - a socket `error` (e.g. connection refused) → same `login.retry(...)` path with the connection error message.
4. `startChat` creates a `TerminalUI` ([ui/terminal.md](ui/terminal.md)) — its constructor stamps `Date.now()` as this user's session start, which is what the sidebar's uptime counts from (see `ui/terminal.md`'s "Uptime" section; it's per-session, not server-wide) — then routes server messages (`message`, `private_message`, `system`, `error`, `room_changed`, `user_joined`, `user_left`, `room_users`, `users_list`, `rooms_list`) to the matching `ui.add*`/`ui.setCurrentRoom`/`ui.setUsers` calls, and maps `/join`, `/msg`, `/who`, `/rooms`, `/nick`, `/clear`, `/help`, `/quit` and plain text to the corresponding protocol messages sent over the socket.
   - `room_users` → `ui.setUsers(...)` — updates the sidebar with who's actually in the current room, pushed by the server on every join/leave/rename (no polling needed).
   - `users_list` (the `/who` reply) → a system line listing everyone online server-wide, across all rooms — kept separate from the sidebar, which is always scoped to the room you're in.
5. On `cancel` (Esc from the login form, before a socket exists), destroys the login screen and exits the process.

## Notes

- `PORT` is read from `process.env.PORT`, defaulting to `4000` — the login form only asks for the IP, not the port.
- No `console.log` calls anywhere in this file or anything it touches while a blessed screen is mounted — blessed owns the full terminal, and raw stdout writes get drawn on top of its buffer, corrupting the UI. Debug output should go through `ui.addSystem(...)` instead.
- The client trusts the server's `room_changed` message to update the displayed room rather than assuming `/join` succeeded locally.
