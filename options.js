const settingsRoot = document.getElementById("settings");
const savedBadge = document.getElementById("saved");
const ioBox = document.getElementById("io");

const COLOR_PRESETS = [
  { name: "Blue", color: "#335fff" },
  { name: "Violet", color: "#6c5ce7" },
  { name: "Forest", color: "#1e9e5a" },
  { name: "Sunset", color: "#e8743b" },
  { name: "Rose", color: "#e0457b" },
];

// ---------- SMALL HELPERS ----------
let savedTimer;
function flashSaved(text = "Saved") {
  savedBadge.textContent = text;
  savedBadge.classList.add("show");
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => savedBadge.classList.remove("show"), 1500);
}

function h(tag, className = "", text = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

async function save(key, value) {
  await chrome.storage.sync.set({ [key]: value });
  flashSaved();
}

// ---------- SETTINGS CONTROLS ----------
function buildControl(item, value) {
  const row = h("label", "row");
  const text = h("div");
  text.append(h("div", "", item.label));
  if (item.hint) text.append(h("div", "hint", item.hint));

  const control = h("div", "control");
  let input = document.createElement("input");

  if (item.type === "toggle") {
    input.type = "checkbox";
    input.checked = value;
    input.addEventListener("change", () => save(item.key, input.checked));
    control.append(input);
  } else if (item.type === "color") {
    input.type = "color";
    input.value = value;
    input.addEventListener("change", () => save(item.key, input.value));
    control.append(input);
  } else if (item.type === "range") {
    input.type = "range";
    input.min = item.min;
    input.max = item.max;
    input.step = item.step;
    input.value = value;
    const out = h("span", "", String(value));
    input.addEventListener("input", () => (out.textContent = input.value));
    input.addEventListener("change", () => save(item.key, Number(input.value)));
    control.append(input, out);
  } else if (item.type === "text") {
    input.type = "text";
    input.value = value;
    input.maxLength = 200;
    input.addEventListener("change", () => save(item.key, input.value.trim()));
    control.append(input);
  } else if (item.type === "select") {
    input = document.createElement("select");
    for (const o of item.options) {
      const opt = h("option", "", o.label);
      opt.value = o.value;
      input.append(opt);
    }
    input.value = value;
    input.addEventListener("change", () => save(item.key, input.value));
    control.append(input);
  }

  row.append(text, control);
  return row;
}

async function renderSettings() {
  settingsRoot.textContent = "";
  const settings = await getSettings();
  for (const group of SETTINGS_SCHEMA) {
    const section = h("section");
    for (const item of group.items) section.append(buildControl(item, settings[item.key]));
    settingsRoot.append(h("h2", "", group.group), section);
  }
}

// ---------- THEMES ----------
const DEFAULT_THEME_PREVIEW = {
  name: "Default (no theme)",
  vars: { navBg: "#ffffff", pageBg: "#f2f4f5", cardBg: "#ffffff", accent: "#335fff" },
};
let editorState = bxSanitizeCustomTheme(null); // the "My theme" being edited

async function renderThemes() {
  const box = document.getElementById("themes");
  box.textContent = "";
  const { theme } = await getSettings();
  const entries = [
    ["off", DEFAULT_THEME_PREVIEW],
    ...BX_THEME_ORDER.map((id) => [id, BX_THEMES[id]]),
    ["custom", bxBuildCustomTheme(editorState)],
  ];

  for (const [id, t] of entries) {
    const card = h("button", id === theme ? "themecard active" : "themecard");
    const nav = h("div");
    nav.style.cssText = `height:14px;background:${t.vars.navBg}`;
    const page = h("div");
    page.style.cssText = `height:46px;position:relative;background:${t.vars.pageBg}`;
    const box1 = h("div");
    box1.style.cssText = `position:absolute;left:8px;top:8px;width:50px;height:30px;background:${t.vars.cardBg}`;
    const btn = h("div");
    btn.style.cssText = `position:absolute;right:8px;bottom:8px;width:26px;height:10px;background:${t.vars.accent}`;
    page.append(box1, btn);
    card.append(nav, page, h("div", "themename", t.name));
    card.addEventListener("click", async () => {
      await save("theme", id);
      renderThemes();
    });
    box.append(card);
  }
}

document.getElementById("randomTheme").addEventListener("click", async () => {
  const { theme } = await getSettings();
  const pool = BX_THEME_ORDER.filter((id) => id !== theme);
  await save("theme", pool[Math.floor(Math.random() * pool.length)]);
  renderThemes();
});

// ---------- THEME EDITOR ----------
function renderThemeEditor() {
  const grid = document.getElementById("themeEditor");
  grid.textContent = "";
  for (const [key, label] of BX_CUSTOM_FIELDS) {
    const row = h("label", "", label);
    const input = document.createElement("input");
    input.type = "color";
    input.value = editorState.vars[key];
    input.addEventListener("input", () => {
      editorState.vars[key] = input.value;
    });
    row.append(input);
    grid.append(row);
  }
  document.getElementById("editorDark").checked = editorState.dark;
  document.getElementById("editorRadius").value = editorState.radius;
}

async function loadThemeEditor() {
  const { customTheme } = await chrome.storage.local.get("customTheme");
  editorState = bxSanitizeCustomTheme(customTheme);
  const base = document.getElementById("editorBase");
  if (!base.childElementCount) {
    for (const id of BX_THEME_ORDER) {
      const opt = h("option", "", BX_THEMES[id].name);
      opt.value = id;
      base.append(opt);
    }
  }
  renderThemeEditor();
  renderThemes();
}

document.getElementById("editorCopy").addEventListener("click", () => {
  const t = BX_THEMES[document.getElementById("editorBase").value];
  const radius = parseInt(t.radius, 10);
  editorState = bxSanitizeCustomTheme({
    dark: t.dark,
    radius: radius <= 2 ? "0px" : radius <= 8 ? "6px" : "10px",
    vars: t.vars,
  });
  renderThemeEditor();
});

document.getElementById("editorDark").addEventListener("change", (e) => {
  editorState.dark = e.target.checked;
});
document.getElementById("editorRadius").addEventListener("change", (e) => {
  editorState.radius = e.target.value;
});

document.getElementById("editorSave").addEventListener("click", async () => {
  editorState = bxSanitizeCustomTheme(editorState);
  await chrome.storage.local.set({ customTheme: editorState });
  await save("theme", "custom");
  renderThemes();
  flashSaved("My theme saved");
});

// ---------- WATCHLIST ----------
async function renderWatchlist() {
  const box = document.getElementById("watchlist");
  box.textContent = "";
  const list = await getWatchlist();
  const ids = Object.keys(list).filter((id) => /^\d+$/.test(id));

  const top = h("div", "listrow");
  const check = h("button", "", "Check prices now");
  check.addEventListener("click", async () => {
    check.textContent = "Checking...";
    try {
      await chrome.runtime.sendMessage({ type: "checkWatchlistNow" });
    } catch (err) {
      console.error(err);
    }
    await renderWatchlist();
    flashSaved("Checked");
  });
  top.append(check, h("span", "hint", "Alerts need browser notifications to be allowed on your computer."));
  box.append(top);

  if (!ids.length) {
    box.append(h("div", "hint pad", "Nothing watched yet. Open an item page and press “Watch item”."));
    return;
  }

  for (const id of ids) {
    const e = list[id];
    const row = h("div", "listrow");

    const info = h("div");
    const link = h("a", "", e.name);
    link.href = `https://www.roblox.com/catalog/${id}`;
    link.target = "_blank";
    link.rel = "noopener";
    const last = e.lastPrice != null ? `${fmt(e.lastPrice)} R$` : "unknown";
    const when = e.lastChecked ? ` · checked ${timeAgo(e.lastChecked)}` : "";
    info.append(link, h("div", "hint", `Last price: ${last}${when}`));

    const target = h("input");
    target.type = "number";
    target.min = "1";
    target.value = e.target;
    target.title = "Alert at or below (R$)";
    target.addEventListener("change", async () => {
      const v = Math.floor(Number(target.value));
      if (!(v > 0)) {
        target.value = e.target;
        return;
      }
      const current = await getWatchlist();
      if (!current[id]) return;
      current[id].target = v;
      current[id].alerted = false;
      await saveWatchlist(current);
      flashSaved();
    });

    const remove = h("button", "danger", "Remove");
    remove.addEventListener("click", async () => {
      const current = await getWatchlist();
      delete current[id];
      await saveWatchlist(current);
      renderWatchlist();
    });

    row.append(info, target, remove);
    box.append(row);
  }
}

// ---------- TRACKED GAMES ----------
async function renderTracked() {
  const box = document.getElementById("tracked");
  box.textContent = "";
  const { trackedGames = {}, gameHistory = {} } = await chrome.storage.local.get(["trackedGames", "gameHistory"]);
  const ids = Object.keys(trackedGames).filter((id) => /^\d+$/.test(id));

  if (!ids.length) {
    box.append(h("div", "hint pad", "No games tracked yet. Press “Track player history” on a game page, or use the Creator dashboard."));
    return;
  }

  for (const id of ids) {
    const row = h("div", "listrow");
    const count = gameHistory[id]?.points?.length || 0;
    const info = h("div");
    info.append(h("div", "", trackedGames[id].name || `Game ${id}`), h("div", "hint", `${fmt(count)} snapshots saved`));

    const buttons = h("div");
    const clear = h("button", "", "Clear data");
    clear.addEventListener("click", async () => {
      const { gameHistory: hist = {} } = await chrome.storage.local.get("gameHistory");
      delete hist[id];
      await chrome.storage.local.set({ gameHistory: hist });
      renderTracked();
    });
    const stop = h("button", "danger", "Stop tracking");
    stop.addEventListener("click", async () => {
      const { trackedGames: t = {} } = await chrome.storage.local.get("trackedGames");
      delete t[id];
      await chrome.storage.local.set({ trackedGames: t });
      renderTracked();
    });
    buttons.append(clear, stop);

    row.append(info, buttons);
    box.append(row);
  }
}

// ---------- PINS ----------
async function renderPins() {
  const box = document.getElementById("pins");
  box.textContent = "";
  const games = await bxGetLocal("pinnedGames");
  const friends = await bxGetLocal("pinnedFriends");
  const gameIds = Object.keys(games).filter((id) => /^\d+$/.test(id));
  const friendIds = Object.keys(friends).filter((id) => /^\d+$/.test(id));

  if (!gameIds.length && !friendIds.length) {
    box.append(h("div", "hint pad", "Nothing pinned yet. Pin games on a game page, and friends on a profile or the Friends panel."));
    return;
  }
  const addRow = (key, id, label, href) => {
    const row = h("div", "listrow");
    const link = h("a", "", label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener";
    const remove = h("button", "danger", "Unpin");
    remove.addEventListener("click", async () => {
      await bxTogglePin(key, id, null);
      renderPins();
    });
    row.append(link, remove);
    box.append(row);
  };
  for (const id of gameIds) addRow("pinnedGames", id, `Game: ${games[id].name}`, `https://www.roblox.com/games/${id}`);
  for (const id of friendIds) {
    const f = friends[id];
    addRow("pinnedFriends", id, `Friend: ${f.displayName || f.name}`, `https://www.roblox.com/users/${id}/profile`);
  }
}

// ---------- ACCENT PRESETS ----------
function renderPresets() {
  const box = document.getElementById("presets");
  box.textContent = "";
  for (const p of COLOR_PRESETS) {
    const b = h("button", "preset", p.name);
    b.style.background = p.color;
    b.addEventListener("click", async () => {
      await save("accentColor", p.color);
      renderSettings(); // refresh the color picker
    });
    box.append(b);
  }
}

// ---------- CUSTOM CSS ----------
const CUSTOM_CSS_MAX = 50000;

async function loadCustomCss() {
  const { customCss = "" } = await chrome.storage.local.get("customCss");
  document.getElementById("customCss").value = customCss;
}

document.getElementById("saveCss").addEventListener("click", async () => {
  const css = document.getElementById("customCss").value.slice(0, CUSTOM_CSS_MAX);
  await chrome.storage.local.set({ customCss: css });
  flashSaved("Custom CSS saved");
});

// ---------- BACKUP AND TOOLS ----------
async function collectBackup() {
  return buildBackup(await getSettings(), await chrome.storage.local.get(null));
}

async function importBackupText(text) {
  try {
    const clean = sanitizeBackup(JSON.parse(text));
    await chrome.storage.sync.set(clean.sync);
    await chrome.storage.local.set(clean.local);
    renderAll();
    flashSaved(`Imported ${Object.keys(clean.sync).length} settings and ${Object.keys(clean.local).length} data items`);
  } catch {
    flashSaved("Invalid backup text");
  }
}

document.getElementById("backupExport").addEventListener("click", async () => {
  ioBox.value = JSON.stringify(await collectBackup(), null, 2);
});

document.getElementById("backupDownload").addEventListener("click", async () => {
  const blob = new Blob([JSON.stringify(await collectBackup(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bloxtra-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.getElementById("backupImport").addEventListener("click", () => importBackupText(ioBox.value));

document.getElementById("backupFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (file) importBackupText(await file.text());
});

document.getElementById("resetPositions").addEventListener("click", async () => {
  const all = await chrome.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith("pos:") || k.startsWith("collapsed:"));
  await chrome.storage.local.remove(keys);
  flashSaved("Positions reset");
});

document.getElementById("clearRecent").addEventListener("click", async () => {
  await chrome.storage.local.remove("recent");
  flashSaved("Cleared");
});

document.getElementById("resetAll").addEventListener("click", async () => {
  if (!confirm("Reset every Bloxtra setting to its default?")) return;
  await chrome.storage.sync.clear(); // settings only; watchlist, pins and history are kept
  await renderSettings();
  renderThemes();
  flashSaved("Reset");
});

// ---------- START ----------
function renderAll() {
  loadThemeEditor();
  loadCustomCss();
  renderSettings();
  renderWatchlist();
  renderTracked();
  renderPins();
}
renderPresets();
renderAll();
// Prices, history and pins change in the background, so refresh the lists when you come back to this tab.
window.addEventListener("focus", () => {
  renderWatchlist();
  renderTracked();
  renderPins();
});
