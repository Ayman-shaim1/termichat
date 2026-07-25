# TermiChat server — docs

One markdown file per source file, mirroring `src/`.

- [index.js](index.md) — TCP server / command dispatch
- [protocol.js](protocol.md) — wire format (mirrors `client/src/protocol.js`)
- [services/auth.service.js](services/auth.service.md) — username/password verification
- [services/user.service.js](services/user.service.md) — connected-socket registry
- [services/room.service.js](services/room.service.md) — rooms + message history
- [services/log.service.js](services/log.service.md) — login attempt audit log
