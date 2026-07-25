# services/room.service.js — `RoomService`

In-memory rooms + bounded message history (max 50 messages per room, oldest dropped first).

## API

- `ensureRoom(name)` — creates the room if it doesn't exist yet (rooms are created on demand by `/join`, not pre-registered).
- `roomExists(name)`.
- `addMessage(name, message)` — pushes to history, trims to `MAX_HISTORY`.
- `history(name)` — returns the room's message array (empty if the room doesn't exist).
- `listRooms()` — all room names, for `/rooms`.

## Notes

- All state is in memory only — restarting the server clears every room and its history. There's no persistence layer.
- `#general` is pre-created at server startup in `index.js` so there's always at least one room to join.
