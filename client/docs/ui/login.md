# ui/login.js — `LoginForm`

Terminal-styled login screen (black background, green text) shown before the chat UI. Collects server IP, username, and password. Runs on its own `blessed.screen`, destroyed on submit/cancel so the caller can mount a different screen cleanly.

## Fields & navigation

- `ip`, `username`, `password` (masked with `censor: true`), rendered as three `blessed.textbox` widgets.
- **↑ / ↓** move between fields in either direction, without touching the typed value.
- **Enter** in a field moves focus to the next one (same as ↓); Enter on the last field (password) submits the form.
- **Esc** cancels from any field.

### Why arrows and not Tab, and why the `submit`/`cancel` events

Each textbox is `inputOnFocus: true`, which means the moment it's focused it calls its own `readInput()` and grabs the entire keypress stream for itself. Inside that read loop (`Textarea.prototype._listener` in blessed), most keys just get appended as text — **including Tab**, which arrives as a literal `\t` character with nothing special-casing it, so binding Tab for navigation types a tab into the field instead of moving focus. Arrow keys are the exception: blessed explicitly no-ops `up`/`down`/`left`/`right` in that same listener (no character appended), so they're safe to repurpose for navigation.

Enter/Escape aren't bound as raw keys at all; they're handled through the native `submit`/`cancel` events `readInput()` itself emits once it decides a line is "done" — trying to intercept them as a keypress instead runs into the same grabbing problem.

### Three bugs deep, in order of how they were found

**1. `field.key(...)` is global, not per-field.** `Element.prototype.key` (what `field.key([...])` calls) delegates to `this.screen.program.key(...)` — a listener on the shared `program` object, **not scoped to whichever field is focused**. The first version bound `field.key(['up'])`/`field.key(['down'])` inside a `this.fields.forEach(...)` loop — one handler per field, three total. Every arrow press fired **all three**, each computing a different "next index" from its own stale loop-closure `i`, and they raced/overwrote each other's `focus()` calls.

**2. `this.screen.key(...)`, bound once, was still dead.** `Textbox.readInput()` sets `screen.grabKeys = true` while a field is reading — i.e. essentially always — and `screen.js`'s key dispatcher explicitly **skips emitting `key <name>` on the screen itself** whenever `grabKeys` is true. The event just never reached a screen-level listener.

**3. The real fix — `field.on('key up', ...)` directly on each field — moved focus but it immediately snapped back.** Blessed still emits `key <name>` directly **on the focused field**, bypassing the `grabKeys` guard (that's how the field's own Enter/Escape handling works), so `field.on('key up'|'key down', ...)` does fire correctly and reach the right field. But calling `newField.focus()` makes blessed emit `'blur'` on whichever field currently has focus, and `readInput()` unconditionally attaches a blur handler (`this.on('blur', this.__done)`) that calls `_done(null, null)` — as if the field had been abandoned. That:
   - emits a `'cancel'` event (the same event a real Escape produces — wired below to quit the whole screen), and
   - since `inputOnFocus` is set on the field, calls blessed's `screen.rewindFocus()`, which pops the just-pushed new field off the focus history and **re-focuses the old one**.

   From the keyboard this looked exactly like "arrows do nothing" — because functionally, focus really did snap right back.

**The fix:** `goToField(index)` now checks `this.screen.focused` for a field that's still `_reading`, and explicitly calls `.cancel()` on it *before* switching focus — under a `this.suppressCancel` flag so the resulting `'cancel'` event doesn't reach `onCancel`. This closes out the old field's read session (removing its blur handler and un-setting `grabKeys`) cleanly, so the subsequent `.focus()` on the new field has nothing left to blur-cancel, and it actually sticks. The `'cancel'` handler checks `this.suppressCancel` to tell "navigated away via ↑/↓" apart from "user actually pressed Escape" — both fire the same event, only intent differs.

`field.on('submit', ...)` (Enter) never had this problem: `Textbox`'s own Enter handling calls `_done()` directly and removes the blur listener as part of its cleanup *before* the handler moves focus to the next field, so by the time `.focus()` runs there's nothing left to blur-trigger.

`goToField(index)` is the single chokepoint every navigation path (↑/↓, Enter-chain, retry, initial focus) goes through — pre-emptive cancel of the old field, then `field.focus() → field.readInput() → screen.render()`, so that sequence is never done inconsistently in one path and not another.

## API

- `new LoginForm()` — builds the screen and calls `goToField(0)` to focus the IP field.
- `onSubmit(cb)` — `cb({ ip, username, password })`, called once all three fields are non-empty and the last field is submitted. `index.js` uses this to open a `SocketService` and send a `login` message — the form itself doesn't know about the network.
- `onCancel(cb)` — called on Esc.
- `showError(text)` / `retry(text)` — `retry` additionally clears the password field, jumps back to it via `goToField`, and resets the busy flag; used after a server-side rejection (`login_error`) or connection error.
- `destroy()` — tears down the screen (`this.screen.destroy()`).

## Validation & busy state

- If any field is empty on submit, shows a red error line and jumps to the password field.
- While waiting for the server's response, `this.busy` is `true` and shows a yellow "connecting..." line; further Enter presses on the password field are ignored until `retry()` (failure) or the caller calls `destroy()` (success) resolves it. This prevents double-submitting a login while the first attempt is still in flight.

## Auth is real now

The password is sent to the server and checked against `server/data/users.json` (see `server/docs/services/auth.service.md`). This form only handles collecting the credentials and displaying the server's `login_ok`/`login_error` response — it does not validate anything itself.
