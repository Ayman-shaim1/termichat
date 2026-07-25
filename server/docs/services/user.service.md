# services/user.service.js — `UserService`

In-memory registry of connected sockets. One instance shared by the whole server.

## User record

```js
{ id, nick, socket, room, authenticated, ip }
```

`id` is an auto-incrementing counter, unique per process run. `nick` defaults to `user_<id>` until login sets it to the username.

## API

- `addUser(socket)` — registers a new connection, returns the record.
- `removeUser(id)` — deregisters on disconnect.
- `getUser(id)`, `findByNick(nick)` (case-insensitive).
- `isNickTaken(nick, excludeId)` — used both at login (username collision) and by `/nick`.
- `setNick(id, nick)`.
- `allUsers()` — every connected socket, authenticated or not.
- `allNicks()` — **only authenticated** users' nicks; this is what `/who` returns, so unauthenticated connections don't leak into the online list.
- `usersInRoom(room)` — used by the server's broadcast helper.
