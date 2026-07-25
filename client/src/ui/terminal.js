import blessed from "blessed";

class TerminalUI {
  constructor() {
    this.screen = blessed.screen({
      mouse: true,
      keyboard: true,
      fullUnicode: true,
      title: "TermiChat",
    });

    this.currentRoom = null;
    this.currentUser = "anonymous";
    this.users = [];
    // This screen is only ever created once a login succeeds, so "now" is
    // exactly this user's session start — uptime is per-session, not
    // server-wide (a second user logging in later has their own clock).
    this.sessionStart = Date.now();
    this.commandCallback = null;
    this.quitCallback = null;

    this.buildLayout();
    this.setupInputHandlers();
    this.inputBox.focus();
    this.screen.render();

    // Ticks the uptime display once a second so it's a live clock, not a
    // value frozen at whatever moment updateInfo() last happened to run.
    this.uptimeTimer = setInterval(() => this.updateInfo(), 1000);
  }

  buildLayout() {
    // ── Barre de titre (haut) ──
    this.titleBar = blessed.box({
      parent: this.screen,
      top: 0,
      left: 0,
      right: 0,
      height: 1,
      tags: true,
      style: { bg: "black", fg: "green" },
    });

    // ── Zone des messages (gauche, principale) ──
    this.messagesBox = blessed.box({
      parent: this.screen,
      top: 2,
      left: 1,
      width: "75%-2",
      bottom: 2,
      tags: true,
      scrollable: true,
      alwaysScroll: true,
      scrollbar: { ch: " ", style: { bg: "green" } },
      mouse: true,
      keys: true,
      style: { bg: "black", fg: "green" },
    });

    // ── Sidebar ONLINE (droite, avec bordure) ──
    this.onlineBox = blessed.box({
      parent: this.screen,
      top: 2,
      right: 1,
      width: "25%-2",
      height: 8,
      label: " ONLINE ",
      tags: true,
      border: { type: "line" },
      style: {
        bg: "black",
        fg: "green",
        border: { fg: "green" },
        label: { fg: "green" },
      },
    });

    // ── Infos room (droite, sous ONLINE) ──
    this.infoBox = blessed.box({
      parent: this.screen,
      top: 11,
      right: 1,
      width: "25%-2",
      height: 5,
      tags: true,
      style: { bg: "black", fg: "green" },
    });

    // ── Ligne de séparation + prompt (bas) ──
    this.separator = blessed.line({
      parent: this.screen,
      bottom: 1,
      left: 0,
      right: 0,
      orientation: "horizontal",
      style: { fg: "green" },
    });

    this.inputBox = blessed.textbox({
      parent: this.screen,
      bottom: 0,
      left: 0,
      right: 0,
      height: 1,
      inputOnFocus: true,
      tags: true,
      style: { bg: "black", fg: "green" },
    });

    this.updateTitle();
    this.updateOnline();
    this.updateInfo();
    this.updatePrompt();

    // Messages de démarrage
    this.addSystem("secure channel established");
    this.messagesBox.pushLine("");
    this.messagesBox.pushLine(
      "{gray-fg}type /help to list available commands{/}",
    );
    this.messagesBox.pushLine("");
  }

  // ── Barre de titre ──
  updateTitle() {
    const roomLabel = this.currentRoom || "no room";
    const left = `{green-fg}termichat — ${roomLabel} — ${this.users.length} users{/}`;
    const right = `{green-fg}/help{/}`;
    const pad = " ".repeat(
      Math.max(1, this.screen.width - `termichat — ${roomLabel} — ${this.users.length} users`.length - 8),
    );
    this.titleBar.setContent(` ${left}${pad}${right} `);
  }

  // ── Sidebar ONLINE ──
  setUsers(users) {
    this.users = users;
    this.updateOnline();
    this.updateTitle();
    this.updateInfo();
    this.screen.render();
  }

  updateOnline() {
    if (this.users.length === 0) {
      this.onlineBox.setContent(" {gray-fg}(no one else here){/}");
      return;
    }
    const lines = this.users.map((u) => {
      const dot = u.status === "away" ? "{gray-fg}○{/}" : "{green-fg}●{/}";
      const label = u.status === "away" ? `${u.nick} (away)` : u.nick;
      return ` ${dot} {green-fg}${label}{/}`;
    });
    this.onlineBox.setContent(lines.join("\n"));
  }

  // ── Infos room ──
  updateInfo() {
    const content =
      `{green-fg}room:{/}    ${this.currentRoom || "no room"}\n` +
      `{green-fg}users:{/}   ${this.users.length} online\n` +
      `{green-fg}uptime:{/}  ${this.getUptime()}`;
    this.infoBox.setContent(content);
    this.screen.render();
  }

  getUptime() {
    const s = Math.floor((Date.now() - this.sessionStart) / 1000);
    const hh = String(Math.floor(s / 3600)).padStart(2, "0");
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  // ── Prompt du bas ──
  updatePrompt() {
    this.inputBox.setContent(`{green-fg}[${this.currentRoom || "no room"}] ${"$"}{/} `);
  }

  // ── Ajout de messages ──
  addMessage(user, text) {
    const time = new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    this.messagesBox.pushLine(
      `{gray-fg}[${time}]{/} {bold}{green-fg}<${user}>{/} {green-fg}${text}{/}`,
    );
    this.messagesBox.setScrollPerc(100);
    this.screen.render();
  }

  addSystem(text) {
    this.messagesBox.pushLine(`{yellow-fg}→ ${text}{/}`);
    this.messagesBox.setScrollPerc(100);
    this.screen.render();
  }

  addError(text) {
    this.messagesBox.pushLine(`{red-fg}✗ ${text}{/}`);
    this.messagesBox.setScrollPerc(100);
    this.screen.render();
  }

  clearMessages() {
    this.messagesBox.setContent('');
    this.screen.render();
  }

  // ── Handlers ──
  setupInputHandlers() {
    this.inputBox.key(["enter"], () => {
      const input = this.inputBox.getValue().trim();
      this.inputBox.clearValue();
      this.inputBox.focus();
      this.screen.render();
      if (!input) return;
      if (this.commandCallback) this.commandCallback(input);
    });

    this.screen.key(["C-c"], () => {
      if (this.quitCallback) this.quitCallback();
    });

    // Refit sur resize
    this.screen.on("resize", () => {
      this.updateTitle();
      this.screen.render();
    });
  }

  setCurrentRoom(room) {
    this.currentRoom = room;
    this.updateTitle();
    this.updateInfo();
    this.updatePrompt();
    this.screen.render();
  }

  setCurrentUser(user) {
    this.currentUser = user;
  }

  onCommand(cb) {
    this.commandCallback = cb;
  }

  onQuit(cb) {
    this.quitCallback = cb;
  }

  render() {
    this.screen.render();
  }

  destroy() {
    clearInterval(this.uptimeTimer);
    this.screen.destroy();
  }
}

export default TerminalUI;
