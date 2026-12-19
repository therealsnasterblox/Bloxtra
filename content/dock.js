// Floating launcher dock on Roblox pages.
// A round Bloxtra button that opens a small sheet with quick toggles, links and status.
// It lives inside a Shadow DOM, so Roblox's own CSS and scripts cannot break it.
// Its styling is in css/dock.css. Everything here is guarded: if the dock fails,
// the rest of Bloxtra keeps working.
(function () {
  const HOST_ID = "bloxtra-dock-host";

  // Switches shown on the "Quick" tab. Keys come from core/settings.js.
  const DOCK_TOGGLES = [
    { key: "showGamePanel", label: "Game panel" },
    { key: "showItemPanel", label: "Item panel" },
    { key: "showProfilePanel", label: "Profile panel" },
    { key: "showFriendsPanel", label: "Friends panel" },
    { key: "showPinsPanel", label: "Pins panel" },
    { key: "showTradeHelper", label: "Trade helper" },
    { key: "friendAlerts", label: "Friend alerts" },
    { key: "dealFinder", label: "Deal finder" },
    { key: "hideAds", label: "Hide ads" },
  ];

  // Buttons on the "Links" tab.
  const LAUNCHER_LINKS = [
    ["🎛 Features", "#features"],
    ["🎨 Themes", "#themes"],
    ["📌 Library", "#library"],
    ["🛠 Tools", "#tools"],
  ];
  const ROBLOX_LINKS = [
    ["🏠 Home", "/home"],
    ["🛒 Marketplace", "/catalog"],
    ["🔁 Trades", "/trades"],
    ["👥 Friends", "/users/friends"],
  ];

  let host = null;
  let parts = null; // the pieces of the dock we need to update later

  const el = (tag, cls = "", text = "") => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => null);

  function stylesheet(file) {
    const link = el("link");
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL(file);
    return link;
  }

  function switchRow(label, checked, onChange) {
    const row = el("label", "dock-toggle");
    const wrap = el("span", "switch");
    const input = el("input");
    input.type = "checkbox";
    input.checked = !!checked;
    input.setAttribute("aria-label", label);
    input.addEventListener("change", () => onChange(input.checked));
    wrap.append(input, el("span", "switch-track"));
    row.append(el("span", "", label), wrap);
    return row;
  }

  // ----- Panes -----
  function renderQuick(pane, settings) {
    pane.textContent = "";
    for (const t of DOCK_TOGGLES) {
      pane.append(
        switchRow(t.label, settings[t.key], async (value) => {
          try {
            await chrome.storage.sync.set({ [t.key]: value });
          } catch (err) {
            console.error("[Bloxtra] dock could not save", err);
            bxLogError("dock save", err);
          }
        })
      );
    }
  }

  function renderLinks(pane) {
    pane.textContent = "";
    const grid = el("div", "dock-links");

    grid.append(el("div", "dock-heading", "Launcher"));
    const open = el("button", "btn btn--primary span-all", "Open launcher");
    open.addEventListener("click", () => send({ type: "openHub", hash: "#home" }));
    grid.append(open);
    for (const [label, hash] of LAUNCHER_LINKS) {
      const b = el("button", "btn", label);
      b.addEventListener("click", () => send({ type: "openHub", hash }));
      grid.append(b);
    }
    const dash = el("button", "btn", "📊 Dashboard");
    dash.addEventListener("click", () => send({ type: "openDashboard" }));
    grid.append(dash);

    grid.append(el("div", "dock-heading", "Roblox"));
    for (const [label, path] of ROBLOX_LINKS) {
      const a = el("a", "btn", label);
      a.href = `https://www.roblox.com${path}`;
      grid.append(a);
    }
    pane.append(grid);
  }

  async function renderStatus(pane, settings) {
    pane.textContent = "";
    const data = await chrome.storage.local.get(["watchlist", "trackedGames", "pinnedGames", "pinnedFriends"]);
    const status = await send({ type: "status" });
    const count = (o) => Object.keys(o || {}).length;
    const themeId = settings.theme;
    const themeName = themeId === "off" ? "Default" : themeId === "custom" ? "My theme" : (BX_THEMES[themeId] || {}).name || "Default";

    let nextCheck = "";
    const alarm = status && (status.alarms || []).find((a) => a.name === "bx-watchlist");
    if (alarm) {
      const min = Math.round((alarm.scheduledTime - Date.now()) / 60000);
      nextCheck = min <= 0 ? "any moment" : `in ${min} min`;
    }

    const rows = [
      ["Theme", themeName],
      ["Watchlist", `${count(data.watchlist)} items`],
      ["Tracked games", String(count(data.trackedGames))],
      ["Pins", `${count(data.pinnedGames)} games · ${count(data.pinnedFriends)} friends`],
    ];
    if (nextCheck) rows.push(["Next price check", nextCheck]);
    for (const [k, v] of rows) {
      const r = el("div", "dock-stat");
      r.append(el("span", "", k), el("span", "", v));
      pane.append(r);
    }
  }

  // ----- Build -----
  function build(settings) {
    host = el("div");
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: "open" });
    for (const file of ["css/tokens.css", "css/base.css", "css/dock.css"]) shadow.append(stylesheet(file));

    const root = el("div", "dock");
    const fab = el("button", "fab");
    fab.setAttribute("aria-label", "Open the Bloxtra launcher dock");
    fab.setAttribute("aria-expanded", "false");
    const logo = el("img");
    logo.src = chrome.runtime.getURL("icon128.png");
    logo.alt = "";
    fab.append(logo);

    const sheet = el("section", "sheet");
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-label", "Bloxtra launcher");

    const head = el("div", "sheet-head");
    const close = el("button", "btn btn--ghost btn--sm", "✕");
    close.setAttribute("aria-label", "Close");
    head.append(el("span", "sheet-title", "Bloxtra"), el("span", "sheet-ver", `v${chrome.runtime.getManifest().version}`), close);

    const tabs = el("nav", "tabs");
    const panes = {};
    for (const [id, label] of [["quick", "Quick"], ["links", "Links"], ["status", "Status"]]) {
      const b = el("button", "tab", label);
      b.dataset.tab = id;
      tabs.append(b);
      panes[id] = el("div", "pane");
      panes[id].hidden = true;
    }
    sheet.append(head, tabs, panes.quick, panes.links, panes.status);
    root.append(fab, sheet);
    shadow.append(root);

    parts = { root, fab, sheet, tabs, panes, settings };
    renderLinks(panes.links);
    tabs.firstElementChild.classList.add("active"); // start on the Quick tab
    panes.quick.hidden = false;

    const showTab = async (id) => {
      for (const b of tabs.children) b.classList.toggle("active", b.dataset.tab === id);
      for (const [pid, p] of Object.entries(panes)) p.hidden = pid !== id;
      if (id === "status") await renderStatus(panes.status, parts.settings);
    };
    tabs.addEventListener("click", (e) => e.target.dataset && e.target.dataset.tab && showTab(e.target.dataset.tab));

    const setOpen = (open) => {
      sheet.hidden = !open;
      fab.setAttribute("aria-expanded", String(open));
      if (open) showTab(tabs.querySelector(".active")?.dataset.tab || "quick");
    };
    fab.addEventListener("click", () => setOpen(sheet.hidden));
    close.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && !sheet.hidden && setOpen(false));
    document.addEventListener(
      "mousedown",
      (e) => {
        if (!sheet.hidden && !e.composedPath().includes(host)) setOpen(false);
      },
      true
    );

    (document.body || document.documentElement).appendChild(host);
  }

  // Creates, updates or removes the dock to match the current settings.
  async function sync() {
    try {
      const settings = await getSettings();
      if (!settings.showDock) {
        if (host) host.remove();
        host = null;
        parts = null;
        return;
      }
      if (!host || !host.isConnected) build(settings);
      parts.settings = settings;
      parts.root.className = `dock dock--${settings.dockSide === "right" ? "right" : "left"}`;
      renderQuick(parts.panes.quick, settings);
    } catch (err) {
      console.error("[Bloxtra] dock failed", err);
      bxLogError("dock", err);
    }
  }

  sync();
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync") sync();
  });
})();
