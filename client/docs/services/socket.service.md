# services/socket.service.js — `SocketService`

Thin wrapper around Node's `net` module for talking to a TermiChat server using the [protocol.md](../protocol.md) line-JSON format.

## API

- `new SocketService(host, port)` — stores connection info, does **not** connect yet.
- `connect()` — opens the TCP connection and wires `data`/`error`/`end` handlers. Incoming bytes are buffered and split on `\n`; each complete line is parsed with `parseMessage` and handed to the message callback.
- `send(cmd, data)` — writes `formatMessage(cmd, data)` to the socket.
- `onConnect(cb)` / `onMessage(cb)` / `onError(cb)` — register callbacks.
- `close()` — destroys the socket.

## Status

Wired into `index.js`: on login submit, a `SocketService(ip, PORT)` is created and `connect()`ed; `login`/`join`/`msg`/`private_msg`/`who`/`rooms`/`nick`/`quit` are all sent through `send()`, and every server push (`login_ok`, `login_error`, `message`, `system`, `error`, etc.) arrives through the single `onMessage` callback, which `index.js` re-registers when moving from the login handshake to `startChat`.

## Gotcha already fixed

Every handler used to have a `console.log`/`console.error` call. That's a problem the moment a blessed screen is mounted at the same time this connects (raw stdout writes corrupt the blessed render — see [../index.md](../index.md)), so they were removed. If you add debug logging back, route it through the UI (`ui.addSystem(...)`) instead.
