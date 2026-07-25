# services/auth.service.js — `AuthService`

Validates username/password against `server/data/users.json`.

## Storage format

```json
[{ "username": "admin", "salt": "<hex>", "hash": "<hex>" }]
```

Passwords are hashed with Node's built-in `crypto.scryptSync` (64-byte key), never stored in plaintext.

## Seeding

If `data/users.json` doesn't exist, `loadUsers()` creates it with four default accounts, so there's always more than one user to test rooms/DMs with:

| username | password |
|---|---|
| `admin` | `admin123` |
| `alice` | `alice123` |
| `bob` | `bob123` |
| `carol` | `carol123` |

This is only meant to make the server runnable and multi-user-testable out of the box — replace or delete these before anything resembling a real deployment. The seed event is logged with `console.log` on startup (usernames only, not passwords).

To add more accounts by hand: call `createUser(username, password)` (exported implicitly via this file's internals — currently not exported, so either export it or just append a `{ username, salt, hash }` object built the same way to `data/users.json` directly) and restart the server, since `loadUsers()` only reads the file once at construction.

## API

- `new AuthService()` — loads (or seeds) the user list into memory once, at server startup.
- `verify(username, password)` — looks up the user case-insensitively, recomputes the scrypt hash with the stored salt, and compares with `crypto.timingSafeEqual` (avoids timing side-channels). Returns `false` for both "user not found" and "wrong password" — the caller shouldn't distinguish the two in the response sent to the client.

## Not handled here

- Account creation/management — there's no `/register` command; users are added by hand-editing `users.json` (or scripting `createUser` in this file).
- Rate limiting / lockout after repeated failures — every attempt is logged via [log.service.md](log.service.md) but nothing currently blocks brute-forcing.
