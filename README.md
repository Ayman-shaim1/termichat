# TermiChat

A terminal chat app: a TCP server with rooms, private messages, and login auth, plus a `blessed`-based CLI client. Pure JavaScript (no TypeScript), newline-delimited JSON over TCP as the wire protocol.

## Structure

```
termichat/
├── client/   — CLI client (blessed terminal UI)
├── server/   — TCP server (rooms, auth, private messages)
```

Each side is its own npm project with its own `package.json` and `node_modules` — see `client/docs/README.md` and `server/docs/README.md` for a file-by-file breakdown of each.

## Running it

Start the server first:

```bash
cd server
npm install
npm start          # listens on PORT env var, default 4000
```

Then the client, in another terminal:

```bash
cd client
npm install
npm start
```

The client prompts for the server IP, a username, and a password. The server seeds four accounts on first run (see `server/docs/services/auth.service.md` for the list) and four default rooms (`#general`, `#random`, `#dev`, `#help`).

## Client commands

`/join <room>` · `/msg <user> <text>` · `/who` · `/rooms` · `/nick <name>` · `/clear` · `/help` · `/quit`

## Docs

- [client/docs/README.md](client/docs/README.md)
- [server/docs/README.md](server/docs/README.md)

Each source file has a matching `.md` doc alongside it, written as the code was written — including the non-obvious bugs found along the way (blessed quirks, protocol gotchas) and why the fix works.
