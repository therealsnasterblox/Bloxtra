const QUICK_TOGGLES = [
  { key: "showGamePanel", label: "Game panel" },
  { key: "showItemPanel", label: "Item panel" },
  { key: "showProfilePanel", label: "Profile panel" },
  { key: "showFriendsPanel", label: "Friends panel" },
  { key: "showPinsPanel", label: "Pins panel" },
  { key: "hideAds", label: "Hide ads and sponsored tiles" },
];

const RECENT_LABELS = { game: "Game", item: "Item", user: "Profile", group: "Group" };
const RECENT_URLS = {
  game: (id) => `https://www.roblox.com/games/${id}`,
  item: (id) => `https://www.roblox.com/catalog/${id}`,
  user: (id) => `https://www.roblox.com/users/${id}/profile`,
  group: (id) => `https://www.roblox.com/groups/${id}`,
};

// Fills a list box with links (ids must be digits, names are shown as plain text).
function fillList(box, entries, emptyText) {
  box.textContent = "";
  if (!entries.length) {
    box.className = "list empty";
    box.textContent = emptyText;
    return;
  }
  for (const e of entries) {
    const a = document.createElement("a");
    a.href = e.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.append(`${e.label} `);
    if (e.when) {
      const small = document.createElement("small");
      small.textContent = e.when;
      a.append(small);
    }
    box.append(a);
  }
}

(async () => {
  // Quick toggles
  const container = document.getElementById("toggles");
  const settings = await getSettings();
  for (const t of QUICK_TOGGLES) {
    const row = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = settings[t.key];
    box.addEventListener("change", () => chrome.storage.sync.set({ [t.key]: box.checked }));
    row.append(box, t.label);
    container.append(row);
  }

  // Pins
  const games = await bxGetLocal("pinnedGames");
  fillList(
    document.getElementById("pinnedGames"),
    Object.entries(games)
      .filter(([id]) => /^\d+$/.test(id))
      .map(([id, g]) => ({ label: g.name, url: `https://www.roblox.com/games/${id}` })),
    "Pin games from a game page."
  );
  const friends = await bxGetLocal("pinnedFriends");
  fillList(
    document.getElementById("pinnedFriends"),
    Object.entries(friends)
      .filter(([id]) => /^\d+$/.test(id))
      .map(([id, f]) => ({ label: f.displayName || f.name, url: `https://www.roblox.com/users/${id}/profile` })),
    "Pin friends from a profile or the Friends panel."
  );

  // Recently viewed (newest first)
  const { recent = [] } = await chrome.storage.local.get("recent");
  fillList(
    document.getElementById("recent"),
    recent
      .filter((r) => RECENT_URLS[r.type] && /^\d+$/.test(r.id))
      .slice(0, 10)
      .map((r) => ({ label: `${RECENT_LABELS[r.type]} · ${r.name}`, url: RECENT_URLS[r.type](r.id), when: timeAgo(r.t) })),
    "Nothing yet. Pages you open show up here."
  );

  document.getElementById("dashboard").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    window.close();
  });
  document.getElementById("open").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
    window.close();
  });
})();
