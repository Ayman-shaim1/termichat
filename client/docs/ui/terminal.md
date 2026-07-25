# ui/terminal.js — `TerminalUI`

The main chat screen (black background, green text). Owns its own `blessed.screen`, created fresh when `index.js` calls `new TerminalUI()` after login.

## Layout

- `titleBar` — top strip: `termichat — <room> — <n> users` on the left, `/help` hint on the right.
- `messagesBox` — main scrollable message pane (75% width, left).
- `onlineBox` — bordered "ONLINE" sidebar listing users and status (● online / ○ away) for the **current room only**. Shows "(no one else here)" until `setUsers()` is called; driven live by the server's `room_users` push (see `index.md` and `server/docs/index.md`'s "Live room presence" section) — no polling required.
- `infoBox` — room / user count / uptime, below the online list. Uptime ticks live (see below), not just on state changes.
- `inputBox` — single-line prompt at the bottom (`[room] $ `).

## API

- `setCurrentUser(user)` / `setCurrentRoom(room)` — update state and re-render title/info/prompt.
- `setUsers(users)` — `[{ nick, status }]`, refreshes the sidebar. `status` is currently always `"online"` from the server (no away/idle detection yet) — `"away"` is only ever set by whoever calls `setUsers` directly.
- `addMessage(user, text)` — appends a timestamped chat line.
- `addSystem(text)` — appends a `{yellow-fg}→ ...{/}` line.
- `addError(text)` — appends a `{red-fg}✗ ...{/}` line.
- `onCommand(cb)` — `cb(input)` fires when Enter is pressed on the input box with non-empty text.
- `onQuit(cb)` — fires on `Ctrl-C`.
- `render()` — force a screen redraw.
- `destroy()` — clears the uptime interval and destroys the screen.

## Uptime

`getUptime()` formats `HH:MM:SS` counted from `this.sessionStart`, set once in the constructor to `Date.now()`. This is **per logged-in-user session**, not server uptime — a `TerminalUI` is only ever constructed once that specific user's login succeeds (`index.js`'s `startChat`), so "now" at construction time is exactly when their session began. Two different users logged in at different times each get their own independent clock; there is deliberately no shared/global start time. A `setInterval(1000)` started in the constructor calls `updateInfo()` every second so the value actually ticks instead of only refreshing when something else (a message, a room change) happens to trigger a render.

(An earlier version tried to show the *server's* uptime instead, via a `server_info` message sent on connect — removed since it was the wrong metric for this field; each user's own session length is what's wanted here.)

## Gotchas

- blessed tag syntax requires the `-fg`/`-bg` suffix (`{green-fg}`, not `{green}`) — the latter renders as literal text instead of being parsed as a color tag.
- `addMessage(user, text)` takes **two** arguments. Passing a single pre-formatted string (as `index.js` originally did) puts the whole string into `user` and leaves `text` as `undefined`, producing `<...> undefined` output.
- Nothing may write to `process.stdout`/`console.log` while this screen is mounted — see the note in [index.md](../index.md).
- `updateOnline()` used to fall back to four hardcoded fake users (`ayman`, `ahmed`, `kestrel`, `noor`) whenever the real list was empty, which was misleading now that the sidebar reflects a real server. Removed in favor of an honest empty state.
- `updateInfo()` used to render `room: #${this.currentRoom}`, hardcoding a `#`. Since the server already sends room names with the `#` included (e.g. `"#general"` in `room_changed`), this produced `##general` once a real join happened. Fixed to use `this.currentRoom` as-is, with `"no room"` shown before the first join (`currentRoom` now defaults to `null` instead of the placeholder `"room1"`).
- `updatePrompt()` had the same `currentRoom`-defaults-to-`null` issue but wasn't caught in the same pass: it interpolated `this.currentRoom` directly with no fallback, so before the first `/join` the input prompt literally read `[null] $`. Fixed to `this.currentRoom || "no room"`, matching the fallback already used in `updateTitle()`/`updateInfo()`.
