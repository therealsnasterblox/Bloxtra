// Toolbar popup: a compact launcher (quick toggles, links, pins, recent).
// Each section is built separately and guarded, so one problem never blanks the popup.

// The switches shown in the popup. Keys come from core/settings.js.
const POPUP_TOGGLES = [
  { key: "showGamePanel", label: "Game panel" },
  { key: "showItemPanel", label: "Item panel" },
  { key: "showProfilePanel", label: "Profile panel" },
  { key: "showFriendsPanel", label: "Friends panel" },
  { key: "showPinsPanel", label: "Pins panel" },
  { key: "showTradeHelper", label: "Trade helper" },
  { key: "hideAds", label: "Hide ads and sponsored tiles" },
  { key: "showDock", label: "Floating dock on Roblox" },
];

// Shortcut buttons. "hub" opens a launcher tab, "url" opens a page.
const POPUP_LINKS = [
  { label: "🎛 Features", hub: "#features" },
  { label: "🎨 Themes", hub: "#themes" },
  { label: "📌 Library", hub: "#library" },
  { label: "🛠 Tools", hub: "#tools" },
  { label: "📊 Dashboard", url: "pages/dashboard.html" },
  { label: "🏠 Roblox home", url: "https://www.roblox.com/home" },
];

function fillList(box, entries, emptyText) {
  box.textContent = "";
  if (!entries.length) {
    box.className = "pop-empty";
    box.textContent = emptyText;
    return;
  }
  for (const e of entries) {
    const a = UI.el("a");
    a.href = e.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.append(`${e.label} `);
    if (e.when) a.append(UI.el("small", "", e.when));
    box.append(a);
  }
}

async function openPage(path) {
  if (/^https?:/.test(path)) await chrome.tabs.create({ url: path });
  else await chrome.tabs.create({ url: chrome.runtime.getURL(path) });
  window.close();
}

(async () => {
  const settings = await getSettings();
  UI.applyAccent(settings.accentColor);

  // Header: how many alert types are on
  await UI.guard("popup header", async () => {
    const alerts = [settings.watchNotifications, settings.dealFinder, settings.friendAlerts || settings.friendAlertGames, settings.spikeAlerts].filter(Boolean).length;
    const pill = UI.$("popAlerts");
    pill.textContent = `${alerts} alert${alerts === 1 ? "" : "s"} on`;
    pill.className = alerts ? "pill pill--ok" : "pill";
    UI.$("popSub").textContent = `Version ${chrome.runtime.getManifest().version}`;
  });

  // Open launcher
  UI.$("openHub").addEventListener("click", () => {
    UI.openHub("#home");
    window.close();
  });

  // Quick toggles
  await UI.guard("popup toggles", async () => {
    const box = UI.$("toggles");
    for (const t of POPUP_TOGGLES) {
      const row = UI.el("label", "pop-toggle");
      row.append(UI.el("span", "", t.label), UI.switchEl(settings[t.key], (v) => UI.save(t.key, v), t.label));
      box.append(row);
    }
  });

  // Links
  await UI.guard("popup links", async () => {
    const box = UI.$("links");
    for (const l of POPUP_LINKS) {
      const b = UI.el("button", "btn", l.label);
      b.addEventListener("click", () => (l.hub ? (UI.openHub(l.hub), window.close()) : openPage(l.url)));
      box.append(b);
    }
  });

  // Pins
  await UI.guard("popup pins", async () => {
    const games = await bxGetLocal("pinnedGames");
    fillList(
      UI.$("pinnedGames"),
      Object.entries(games).filter(([id]) => /^\d+$/.test(id)).map(([id, g]) => ({ label: g.name, url: `https://www.roblox.com/games/${id}` })),
      "Pin games from a game page."
    );
    const friends = await bxGetLocal("pinnedFriends");
    fillList(
      UI.$("pinnedFriends"),
      Object.entries(friends).filter(([id]) => /^\d+$/.test(id)).map(([id, f]) => ({ label: f.displayName || f.name, url: `https://www.roblox.com/users/${id}/profile` })),
      "Pin friends from a profile or the Friends panel."
    );
  });

  // Recently viewed
  await UI.guard("popup recent", async () => {
    const { recent = [] } = await chrome.storage.local.get("recent");
    fillList(
      UI.$("recent"),
      recent
        .filter((r) => UI.recentUrl(r.type, r.id))
        .slice(0, 10)
        .map((r) => ({ label: `${UI.RECENT_LABELS[r.type]} · ${r.name}`, url: UI.recentUrl(r.type, r.id), when: timeAgo(r.t) })),
      "Nothing yet. Pages you open show up here."
    );
  });
})();
