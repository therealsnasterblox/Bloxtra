// Default value for every setting. Add new features here first.
const BLOXTRA_DEFAULTS = {
  // General
  showDock: true,
  dockSide: "left",
  accentColor: "#335fff",
  panelOpacity: 0.95,
  startCollapsed: false,
  // Pins
  showPinsPanel: true,
  pinsEverywhere: false,
  // Game pages
  showGamePanel: true,
  showLikeRatio: true,
  showCopyButtons: true,
  showServerTools: true,
  serverListSize: 8,
  showServerPing: true,
  showRegion: true,
  closestSampleSize: 10,
  regionBlacklist: "",
  showFriendsHere: true,
  showGameExtras: true,
  showHistory: true,
  historyIntervalMin: 10,
  spikeAlerts: true,
  spikePercent: 50,
  spikeMinPlayers: 20,
  // Item pages and watchlist
  showItemPanel: true,
  showPriceHistory: true,
  showWatchlist: true,
  watchNotifications: true,
  watchIntervalMin: 5,
  // Deal finder
  dealFinder: false,
  dealIntervalMin: 15,
  dealMinDiscount: 15,
  dealMinRap: 500,
  dealMaxItems: 20,
  // Trades
  showTradeHelper: true,
  tradeLopsidedPercent: 25,
  // Profile pages
  showProfilePanel: true,
  showJoinDate: true,
  showLastOnline: true,
  showCopyUserId: true,
  showInventoryValue: true,
  inventoryMaxPages: 5,
  showProfileExtras: true,
  // Friends
  showFriendsPanel: true,
  friendAlerts: true,
  friendAlertGames: true,
  friendAlertIntervalMin: 2,
  // Group pages
  showGroupPanel: true,
  showGroupLookup: true,
  // Quality of life
  hideAds: true,
  applySiteAccent: false,
  trackRecent: true,
  // Themes
  theme: "off", // "off", "custom" or a theme id from theme-data.js
  customCssEnabled: false,
  themeSchedule: false,
  nightTheme: "midnight",
  nightStart: 20,
  nightEnd: 7,
};

const BLOXTRA_THEME_CHOICES = [
  ...Object.entries(BX_THEMES).map(([value, t]) => ({ value, label: t.name })),
  { value: "custom", label: "My theme" },
];

// The settings page is built from this list. One entry = one control.
// Control types: toggle, color, range (min/max/step), text, select (options).
const SETTINGS_SCHEMA = [
  {
    group: "General",
    items: [
      { key: "showDock", label: "Floating launcher dock on Roblox pages", type: "toggle", hint: "The round Bloxtra button. Opens quick toggles, links and status." },
      { key: "dockSide", label: "Dock position", type: "select", options: [{ value: "left", label: "Bottom left" }, { value: "right", label: "Bottom right" }] },
      { key: "accentColor", label: "Accent color", type: "color" },
      { key: "panelOpacity", label: "Panel opacity", type: "range", min: 0.5, max: 1, step: 0.05 },
      { key: "startCollapsed", label: "Start panels collapsed", type: "toggle", hint: "A panel you collapse or expand yourself is remembered instead." },
    ],
  },
  {
    group: "Pins",
    items: [
      { key: "showPinsPanel", label: "Pins panel (pinned games and friends)", type: "toggle", hint: "Pin games on a game page and friends on a profile or the Friends panel." },
      { key: "pinsEverywhere", label: "Show the Pins panel on every Roblox page", type: "toggle", hint: "Off = only on the home page." },
    ],
  },
  {
    group: "Game pages",
    items: [
      { key: "showGamePanel", label: "Game info panel", type: "toggle" },
      { key: "showLikeRatio", label: "Like ratio", type: "toggle" },
      { key: "showCopyButtons", label: "Copy Place / Universe ID buttons", type: "toggle" },
      { key: "showServerTools", label: "Server finder (smallest, random, hop, closest, list)", type: "toggle" },
      { key: "serverListSize", label: "Servers shown in the list", type: "range", min: 3, max: 25, step: 1 },
      { key: "showServerPing", label: "Show Roblox-reported ping and FPS", type: "toggle" },
      { key: "showRegion", label: "Region lookup, filter, blacklist and “Join closest”", type: "toggle", hint: "Sends server IPs (and your own IP) to ipwho.is to find locations." },
      { key: "closestSampleSize", label: "Servers checked by “Join closest”", type: "range", min: 5, max: 25, step: 1 },
      { key: "regionBlacklist", label: "Region blacklist", type: "text", hint: "Comma separated, e.g. Singapore, Mumbai. Used by Join closest, Hop and the server list." },
      { key: "showFriendsHere", label: "“Friends here” button", type: "toggle" },
      { key: "showGameExtras", label: "“More info” button (badges, game passes, updates)", type: "toggle" },
      { key: "showHistory", label: "Player history graph", type: "toggle", hint: "Appears after you press “Track player history” on a game." },
      { key: "historyIntervalMin", label: "Minutes between history snapshots", type: "range", min: 5, max: 60, step: 5 },
      { key: "spikeAlerts", label: "Alert when a tracked game's players spike or drop", type: "toggle" },
      { key: "spikePercent", label: "Spike size (% change between snapshots)", type: "range", min: 10, max: 200, step: 5 },
      { key: "spikeMinPlayers", label: "Ignore games with fewer players than", type: "range", min: 1, max: 500, step: 1 },
    ],
  },
  {
    group: "Item pages and watchlist",
    items: [
      { key: "showItemPanel", label: "Item info panel", type: "toggle" },
      { key: "showPriceHistory", label: "Price history graph (limiteds)", type: "toggle" },
      { key: "showWatchlist", label: "Watch item / price alert controls", type: "toggle" },
      { key: "watchNotifications", label: "Browser notifications for price alerts", type: "toggle" },
      { key: "watchIntervalMin", label: "Minutes between price checks", type: "range", min: 1, max: 60, step: 1 },
    ],
  },
  {
    group: "Deal finder",
    items: [
      { key: "dealFinder", label: "Deal finder (alerts only, never buys)", type: "toggle", hint: "Checks your watchlist and recently viewed items for listings well below their recent average price." },
      { key: "dealIntervalMin", label: "Minutes between deal scans", type: "range", min: 5, max: 120, step: 5 },
      { key: "dealMinDiscount", label: "Alert when this % below recent average", type: "range", min: 5, max: 90, step: 5 },
      { key: "dealMinRap", label: "Ignore items with a recent average below (R$)", type: "range", min: 0, max: 20000, step: 100 },
      { key: "dealMaxItems", label: "Items checked per scan", type: "range", min: 5, max: 40, step: 1 },
    ],
  },
  {
    group: "Trades",
    items: [
      { key: "showTradeHelper", label: "Trade helper on the Trades page (read only)", type: "toggle" },
      { key: "tradeLopsidedPercent", label: "Warn when you give this % more than you get", type: "range", min: 5, max: 90, step: 5 },
    ],
  },
  {
    group: "Profile pages",
    items: [
      { key: "showProfilePanel", label: "Profile info panel", type: "toggle" },
      { key: "showJoinDate", label: "Join date and account age", type: "toggle" },
      { key: "showLastOnline", label: "Last online and status", type: "toggle" },
      { key: "showCopyUserId", label: "Copy user ID button", type: "toggle" },
      { key: "showInventoryValue", label: "Inventory value button (limiteds RAP)", type: "toggle" },
      { key: "inventoryMaxPages", label: "Inventory pages to load (100 items each)", type: "range", min: 1, max: 20, step: 1 },
      { key: "showProfileExtras", label: "“More info” button (past usernames, mutual friends, counts, badges)", type: "toggle" },
    ],
  },
  {
    group: "Friends",
    items: [
      { key: "showFriendsPanel", label: "Friends panel (search, sort, pin, join)", type: "toggle" },
      { key: "friendAlerts", label: "Notify when a pinned friend comes online", type: "toggle" },
      { key: "friendAlertGames", label: "Notify when a pinned friend joins a game", type: "toggle" },
      { key: "friendAlertIntervalMin", label: "Minutes between friend checks", type: "range", min: 1, max: 15, step: 1 },
    ],
  },
  {
    group: "Group pages",
    items: [
      { key: "showGroupPanel", label: "Group info panel", type: "toggle" },
      { key: "showGroupLookup", label: "Find member lookup", type: "toggle" },
    ],
  },
  {
    group: "Quality of life",
    items: [
      { key: "hideAds", label: "Hide ads and sponsored tiles", type: "toggle" },
      { key: "applySiteAccent", label: "Use accent color on Roblox buttons", type: "toggle", hint: "Ignored while a theme is on (themes set their own button color)." },
      { key: "trackRecent", label: "Keep a “recently viewed” list", type: "toggle", hint: "Shown in the toolbar popup." },
    ],
  },
  {
    group: "Theme options",
    tab: "themes", // shown on the Themes tab instead of Features
    items: [
      { key: "customCssEnabled", label: "Apply my custom CSS", type: "toggle", hint: "Write it in the Custom CSS box lower on this page." },
      { key: "themeSchedule", label: "Switch to a night theme on a schedule", type: "toggle" },
      { key: "nightTheme", label: "Night theme", type: "select", options: BLOXTRA_THEME_CHOICES },
      { key: "nightStart", label: "Night starts at (hour, 0-23)", type: "range", min: 0, max: 23, step: 1 },
      { key: "nightEnd", label: "Night ends at (hour, 0-23)", type: "range", min: 0, max: 23, step: 1 },
    ],
  },
];

async function getSettings() {
  // Saved values, falling back to the defaults above. A storage problem never throws.
  try {
    return await chrome.storage.sync.get(BLOXTRA_DEFAULTS);
  } catch (err) {
    console.error("[Bloxtra] could not read settings", err);
    return { ...BLOXTRA_DEFAULTS };
  }
}

// Keeps the last 30 problems so the launcher can show them (Tools > Diagnostics).
// Never throws: logging a problem must not cause another one.
async function bxLogError(source, err) {
  try {
    const { errorLog = [] } = await chrome.storage.local.get("errorLog");
    errorLog.push({
      t: Date.now(),
      source: String(source).slice(0, 60),
      message: String((err && err.message) || err).slice(0, 200),
    });
    await chrome.storage.local.set({ errorLog: errorLog.slice(-30) });
  } catch (e) {
    /* ignore */
  }
}

// Cleans settings text pasted into Import: unknown keys, wrong types,
// bad colors, unknown themes and out-of-range numbers are dropped or clamped.
function sanitizeSettings(data) {
  const items = {};
  for (const g of SETTINGS_SCHEMA) for (const it of g.items) items[it.key] = it;

  const clean = {};
  for (const [key, def] of Object.entries(BLOXTRA_DEFAULTS)) {
    if (!data || !(key in data) || typeof data[key] !== typeof def) continue;
    let v = data[key];
    const it = items[key] || {};
    if (key === "accentColor" && !/^#[0-9a-fA-F]{6}$/.test(v)) continue;
    if (key === "theme" && v !== "off" && v !== "custom" && !BX_THEMES[v]) continue;
    if (it.type === "range") {
      if (!Number.isFinite(v)) continue;
      v = Math.min(it.max, Math.max(it.min, v));
    }
    if (it.type === "text") v = v.slice(0, 200);
    if (it.type === "select" && !it.options.some((o) => o.value === v)) continue;
    clean[key] = v;
  }
  return clean;
}

// ---------- BACKUP ----------
const BACKUP_LOCAL_KEYS = ["watchlist", "trackedGames", "gameHistory", "pinnedGames", "pinnedFriends", "customCss", "customTheme"];

// Builds the backup object from the raw storage contents.
function buildBackup(syncSettings, local) {
  const b = { app: "Bloxtra", version: 2, exported: new Date().toISOString(), settings: syncSettings, positions: {}, collapsed: {} };
  for (const k of BACKUP_LOCAL_KEYS) if (k in local) b[k] = local[k];
  for (const [k, v] of Object.entries(local)) {
    if (k.startsWith("pos:")) b.positions[k] = v;
    else if (k.startsWith("collapsed:")) b.collapsed[k] = v;
  }
  return b;
}

// Validates backup text before it is written to storage. Returns { sync, local }.
function sanitizeBackup(data) {
  const isId = (k) => /^\d+$/.test(k);
  const str = (v, n = 200) => String(v ?? "").slice(0, n);
  const num = (v) => (Number.isFinite(v) ? v : null);
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const out = { sync: sanitizeSettings(data?.settings), local: {} };
  const L = out.local;

  if (data?.watchlist) {
    L.watchlist = {};
    for (const [id, e] of Object.entries(obj(data.watchlist))) {
      if (!isId(id) || !e || !(e.target > 0)) continue;
      L.watchlist[id] = {
        name: str(e.name), target: Math.floor(e.target), added: num(e.added) ?? Date.now(),
        lastPrice: num(e.lastPrice), lastChecked: num(e.lastChecked), alerted: !!e.alerted,
      };
    }
  }
  if (data?.trackedGames) {
    L.trackedGames = {};
    for (const [id, e] of Object.entries(obj(data.trackedGames))) {
      if (!isId(id) || !e) continue;
      L.trackedGames[id] = { name: str(e.name), placeId: num(e.placeId), added: num(e.added) ?? Date.now() };
    }
  }
  if (data?.pinnedGames) {
    L.pinnedGames = {};
    for (const [id, e] of Object.entries(obj(data.pinnedGames))) {
      if (!isId(id) || !e) continue;
      L.pinnedGames[id] = { name: str(e.name), universeId: num(e.universeId), added: num(e.added) ?? Date.now() };
    }
  }
  if (data?.pinnedFriends) {
    L.pinnedFriends = {};
    for (const [id, e] of Object.entries(obj(data.pinnedFriends))) {
      if (!isId(id) || !e) continue;
      L.pinnedFriends[id] = { name: str(e.name), displayName: str(e.displayName), added: num(e.added) ?? Date.now() };
    }
  }
  if (data?.gameHistory) {
    L.gameHistory = {};
    for (const [id, h] of Object.entries(obj(data.gameHistory))) {
      if (!isId(id) || !h || !Array.isArray(h.points)) continue;
      const points = h.points
        .filter((p) => Array.isArray(p) && p.length >= 2 && p.slice(0, 4).every(Number.isFinite))
        .slice(-2000)
        .map((p) => [p[0], p[1], p[2] || 0, p[3] || 0]);
      const updates = Array.isArray(h.updates) ? h.updates.map((u) => str(u, 40)).slice(-50) : [];
      L.gameHistory[id] = { name: str(h.name), points, updates };
    }
  }
  if (typeof data?.customCss === "string") L.customCss = data.customCss.slice(0, 50000);
  if (data?.customTheme) L.customTheme = bxSanitizeCustomTheme(data.customTheme);
  for (const [k, v] of Object.entries(obj(data?.positions))) {
    if (k.startsWith("pos:") && v && Number.isFinite(v.left) && Number.isFinite(v.top)) {
      L[k.slice(0, 60)] = { left: Math.round(v.left), top: Math.round(v.top) };
    }
  }
  for (const [k, v] of Object.entries(obj(data?.collapsed))) {
    if (k.startsWith("collapsed:") && typeof v === "boolean") L[k.slice(0, 60)] = v;
  }
  return out;
}

// ---------- SHARED STORAGE HELPERS ----------
// The watchlist is used by the item page, the settings page and the background worker.
async function getWatchlist() {
  const { watchlist } = await chrome.storage.local.get("watchlist");
  return watchlist || {};
}
async function saveWatchlist(list) {
  await chrome.storage.local.set({ watchlist: list });
}
