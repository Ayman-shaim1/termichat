import blessed from "blessed";

// Terminal-styled login screen: collects the server IP, a username and a password
// before the chat UI is shown. Runs on its own blessed.screen, which is destroyed
// once the form is submitted so the caller can mount the main TerminalUI cleanly.
class LoginForm {
  constructor() {
    this.screen = blessed.screen({
      mouse: true,
      keyboard: true,
      fullUnicode: true,
      title: "TermiChat — Login",
    });

    this.submitCallback = null;
    this.cancelCallback = null; 

    this.buildLayout();
    this.wireNavigation();

    this.goToField(0);
  }

  buildLayout() {
    this.box = blessed.box({
      parent: this.screen,
      top: "center",
      left: "center",
      width: 50,
      height: 13,
      label: " TermiChat login ",
      border: { type: "line" },
      tags: true,
      style: {
        bg: "black",
        fg: "green",
        border: { fg: "green" },
        label: { fg: "green" },
      },
    });

    blessed.text({
      parent: this.box,
      top: 1,
      left: 2,
      content: "server ip",
      style: { fg: "green" },
    });

    this.ipField = blessed.textbox({
      parent: this.box,
      top: 2,
      left: 2,
      right: 2,
      height: 1,
      inputOnFocus: true,
      style: { bg: "black", fg: "green", focus: { fg: "white" } },
    });

    blessed.text({
      parent: this.box,
      top: 4,
      left: 2,
      content: "username",
      style: { fg: "green" },
    });

    this.userField = blessed.textbox({
      parent: this.box,
      top: 5,
      left: 2,
      right: 2,
      height: 1,
      inputOnFocus: true,
      style: { bg: "black", fg: "green", focus: { fg: "white" } },
    });

    blessed.text({
      parent: this.box,
      top: 7,
      left: 2,
      content: "password",
      style: { fg: "green" },
    });

    this.passField = blessed.textbox({
      parent: this.box,
      top: 8,
      left: 2,
      right: 2,
      height: 1,
      inputOnFocus: true,
      censor: true,
      style: { bg: "black", fg: "green", focus: { fg: "white" } },
    });

    this.hint = blessed.text({
      parent: this.box,
      bottom: 0,
      left: 2,
      content: "{gray-fg}↑/↓: move   enter: next field / submit   esc: quit{/}",
      tags: true,
    });

    this.errorText = blessed.text({
      parent: this.box,
      bottom: 1,
      left: 2,
      content: "",
      tags: true,
    });

    this.fields = [this.ipField, this.userField, this.passField];
  }

  // Focuses `this.fields[index]` and (re-)starts its input reading loop —
  // every navigation path (enter, up/down, retry) goes through this so the
  // "focus + readInput + render" trio is never done inconsistently.
  //
  // Why the pre-emptive `.cancel()`: moving focus to a new field makes
  // blessed emit 'blur' on whichever field currently has it. If that old
  // field is still mid-`readInput()` (true for arrow-key navigation — up/down
  // don't end a field's read session the way Enter/Escape do), its own blur
  // handler fires `_done(null, null)`, which (a) emits a 'cancel' event —
  // wired below to quit the whole screen — and (b) calls blessed's
  // `rewindFocus()`, which snaps focus straight back to the field we're
  // trying to leave. Both only happen via that blur path; closing the old
  // field's read session ourselves first (suppressing the resulting
  // 'cancel', since this isn't a real Escape) means the later `.focus()`
  // call has nothing left to blur-cancel, so it actually sticks.
  goToField(index) {
    const current = this.screen.focused;
    if (current && current._reading) {
      this.suppressCancel = true;
      current.cancel();
      this.suppressCancel = false;
    }

    const field = this.fields[index];
    field.focus();
    field.readInput();
    this.screen.render();
  }

  wireNavigation() {
    // blessed's Textbox grabs the whole keypress stream while it is reading
    // input (inputOnFocus), so per-key bindings for enter/escape never fire —
    // we chain off the native 'submit' (enter) / 'cancel' (escape) events
    // readInput() itself emits instead. Up/Down are different: blessed's
    // Textarea explicitly ignores arrow keys (no character gets appended to
    // the field), so repurposing them for navigation is safe. Tab is NOT
    // safe — it isn't special-cased and gets typed as a literal '\t'.
    //
    // Two failed attempts before this one, both worth remembering:
    //  1. `field.key(['up'|'down'], ...)` inside the forEach below: that
    //     method binds on the shared `program` object, not on the specific
    //     field — a *global* listener. All 3 fields' handlers fired on every
    //     press, each computing a different next-index from its own stale
    //     closure, and they raced/cancelled out. Arrows appeared dead.
    //  2. `this.screen.key(['up'|'down'], ...)`, bound once: still dead,
    //     because `Textbox.readInput()` sets `screen.grabKeys = true` while
    //     a field is reading (i.e. essentially always, since fields are
    //     perpetually in read mode) — and `screen.js`'s key dispatcher
    //     explicitly skips emitting `key <name>` *on the screen* whenever
    //     `grabKeys` is true. The screen-level event just never fires.
    //  What still fires even with grabKeys on: blessed's dispatcher emits
    //  `key <name>` directly on the *focused element* regardless of
    //  grabKeys (that's the mechanism readInput's own enter/escape handling
    //  relies on). So binding straight on each field's own EventEmitter —
    //  `field.on('key up', ...)`, not `field.key([...])` — is a true
    //  per-instance listener that actually receives the event.
    this.fields.forEach((field, i) => {
      const isLast = i === this.fields.length - 1;

      field.on("key up", () => {
        this.goToField((i - 1 + this.fields.length) % this.fields.length);
      });

      field.on("key down", () => {
        this.goToField((i + 1) % this.fields.length);
      });

      field.on("submit", () => {
        if (isLast) {
          this.trySubmit();
          return;
        }
        this.goToField(i + 1);
      });

      field.on("cancel", () => {
        // Fires both on a real Escape press AND as a side effect of the
        // pre-emptive `.cancel()` goToField() does when navigating away from
        // this field via up/down — only react to the former.
        if (this.suppressCancel) return;
        if (this.cancelCallback) this.cancelCallback();
      });
    });
  }

  trySubmit() {
    if (this.busy) return;

    const ip = this.ipField.getValue().trim();
    const username = this.userField.getValue().trim();
    const password = this.passField.getValue();

    if (!ip || !username || !password) {
      this.showError("All fields are required");
      this.goToField(this.fields.length - 1);
      return;
    }

    this.busy = true;
    this.errorText.setContent("{yellow-fg}connecting...{/}");
    this.screen.render();

    if (this.submitCallback) {
      this.submitCallback({ ip, username, password });
    }
  }

  showError(text) {
    this.errorText.setContent(`{red-fg}✗ ${text}{/}`);
    this.screen.render();
  }

  // Used after a server-side rejection (e.g. login_error): shows the message
  // and re-opens the password field so the user can retry without re-typing
  // the IP/username.
  retry(text) {
    this.busy = false;
    this.showError(text);
    this.passField.clearValue();
    this.goToField(this.fields.length - 1);
  }

  onSubmit(cb) {
    this.submitCallback = cb;
  }

  onCancel(cb) {
    this.cancelCallback = cb;
  }

  destroy() {
    this.screen.destroy();
  }
}

export default LoginForm;
