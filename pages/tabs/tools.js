// Tools tab: backup, maintenance and diagnostics.
(function () {
  async function collectBackup() {
    return buildBackup(await getSettings(), await chrome.storage.local.get(null));
  }

  // ===== Backup =====
  function backupCard(api) {
    const { card, body } = UI.card("Backup", "Includes settings, watchlist, tracked games and history, pins, My theme, custom CSS and panel positions.");
    const text = UI.el("textarea", "textarea mt-sm");
    text.spellcheck = false;
    text.placeholder = "Backup text appears here. Paste backup text here to import it.";

    const importText = async (raw) => {
      try {
        const clean = sanitizeBackup(JSON.parse(raw));
        await chrome.storage.sync.set(clean.sync);
        await chrome.storage.local.set(clean.local);
        UI.toast(`Imported ${Object.keys(clean.sync).length} settings and ${Object.keys(clean.local).length} data items`);
        api.refresh();
      } catch (err) {
        UI.toast("That isn't valid backup text", "error");
        bxLogError("import backup", err);
      }
    };

    const download = UI.el("button", "btn btn--primary", "Download backup file");
    download.addEventListener("click", async () => {
      await UI.guard("download backup", async () => {
        const blob = new Blob([JSON.stringify(await collectBackup(), null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = UI.el("a");
        a.href = url;
        a.download = `bloxtra-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    });
    const show = UI.el("button", "btn", "Show backup as text");
    show.addEventListener("click", async () => {
      text.value = JSON.stringify(await collectBackup(), null, 2);
    });
    const imp = UI.el("button", "btn", "Import from the text box");
    imp.addEventListener("click", () => importText(text.value));
    const file = UI.el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.setAttribute("aria-label", "Import from file");
    file.addEventListener("change", async () => {
      if (file.files[0]) importText(await file.files[0].text());
    });

    const buttons = UI.el("div", "cluster mt-sm");
    buttons.append(download, show, imp);
    const fileRow = UI.el("div", "cluster mt-sm");
    fileRow.append(UI.el("span", "hint", "Import from file:"), file);
    body.append(buttons, fileRow, text);
    return card;
  }

  // ===== Maintenance =====
  function maintenanceCard(api) {
    const { card, body } = UI.card("Maintenance");
    const row = (title, hint, label, kind, action) => {
      const block = UI.el("div", "tool-block");
      block.append(UI.el("h3", "", title), UI.el("div", "hint", hint));
      const cluster = UI.el("div", "cluster");
      const b = UI.el("button", `btn ${kind}`, label);
      b.addEventListener("click", () => UI.guard(title, action));
      cluster.append(b);
      block.append(cluster);
      body.append(block);
    };
    row("Panel positions", "Puts every panel back where it started.", "Reset panel positions", "", async () => {
      const all = await chrome.storage.local.get(null);
      await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith("pos:") || k.startsWith("collapsed:")));
      UI.toast("Positions reset");
    });
    row("Recently viewed", "Clears the list shown on Home and in the popup.", "Clear recently viewed", "", async () => {
      await chrome.storage.local.remove("recent");
      UI.toast("Cleared");
    });
    row("Settings", "Puts every setting back to its default. Your watchlist, pins and history are kept.", "Reset all settings", "btn--danger", async () => {
      if (!confirm("Reset every Bloxtra setting to its default?")) return;
      await chrome.storage.sync.clear();
      UI.applyAccent(BLOXTRA_DEFAULTS.accentColor);
      UI.toast("Reset");
      api.refresh();
    });
    return card;
  }

  // ===== Diagnostics =====
  async function diagnosticsCard(api) {
    const { card, tools, body } = UI.card("Diagnostics", "Helps you (or me) find out why something isn't working.");
    const manifest = chrome.runtime.getManifest();
    const local = await UI.guard("read log", () => chrome.storage.local.get("errorLog"), {});
    const errors = (local.errorLog || []).slice().reverse();
    const bytes = await UI.guard("storage size", () => chrome.storage.local.getBytesInUse(null), null);

    const facts = UI.el("div", "tool-block");
    facts.append(
      UI.el("div", "", `Version ${manifest.version}`),
      UI.el("div", "hint", bytes === null ? "Storage size unavailable" : `Saved data: ${(bytes / 1024).toFixed(1)} KB`),
      UI.el("div", "hint", "To see page errors: press F12 on a Roblox page, open Console, and look for lines starting with [Bloxtra].")
    );
    body.append(facts);

    const copy = UI.el("button", "btn btn--sm", "Copy debug info");
    copy.addEventListener("click", async () => {
      const settings = await getSettings();
      const info = JSON.stringify({ version: manifest.version, browser: navigator.userAgent, settings, errors: errors.slice(0, 10) }, null, 2);
      try {
        await navigator.clipboard.writeText(info);
        UI.toast("Debug info copied");
      } catch {
        UI.toast("Couldn't copy", "error");
      }
    });
    tools.append(copy);

    if (errors.length) {
      const clear = UI.el("button", "btn btn--sm btn--danger", "Clear log");
      clear.addEventListener("click", async () => {
        await chrome.storage.local.remove("errorLog");
        api.refresh();
      });
      tools.append(clear);
      const log = UI.el("div", "tool-block");
      log.append(UI.el("h3", "", "Recent problems"));
      for (const e of errors.slice(0, 15)) {
        const r = UI.el("div", "log-row");
        r.append(UI.el("span", "log-time", new Date(e.t).toLocaleString()), UI.el("span", "", `${e.source}: ${e.message}`));
        log.append(r);
      }
      body.append(log);
    } else {
      body.append(UI.empty("No problems recorded."));
    }
    return card;
  }

  LAUNCHER_TABS.push({
    id: "tools",
    label: "Tools",
    icon: "🛠",
    order: 5,
    title: "Tools",
    subtitle: "Backup, maintenance and diagnostics.",

    async render(root, api) {
      root.append(backupCard(api), maintenanceCard(api), await diagnosticsCard(api));
    },
  });
})();
