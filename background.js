// Chrome and Edge load the helper files with importScripts; Firefox lists them in the manifest.
if (typeof importScripts === "function") importScripts("core/theme-data.js", "core/settings.js");

// ---------- CONFIG ----------
const BG = {
  tag: "[Bloxtra]",
  historyMaxPoints: 2000,   // per game (about 2 weeks at 10 minute snapshots)
  updatesMax: 50,           // game update dates remembered per game
  minSnapshotGapMs: 120000, // ignore a snapshot if the last one is newer than this
  watchDelayMs: 500,        // pause between price checks
  dealDelayMs: 400,         // pause between deal-finder requests
};
const BG_PRESENCE_URL = "https://presence.roblox.com/v1/presence/users";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isId = (s) => /^\d+$/.test(String(s));
const geoCache = new Map();
const running = { watch: false, deals: false, friends: false };

function notify(id, title, message) {
  chrome.notifications.create(id, { type: "basic", iconUrl: "icon128.png", title, message });
}

// ---------- MESSAGES FROM PAGES ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return; // only our own extension
  const fail = (err) => sendResponse({ error: String(err.message || err) });

  switch (msg.type) {
    case "openSettings": // (older name, same as openHub)
    case "openHub":
      openExtPage("pages/launcher.html", cleanHash(msg.hash)).then(() => sendResponse({ ok: true })).catch(fail);
      return true;
    case "openDashboard":
      openExtPage("pages/dashboard.html", "").then(() => sendResponse({ ok: true })).catch(fail);
      return true;
    case "status":
      chrome.alarms
        .getAll()
        .then((alarms) => sendResponse({ alarms: alarms.map((a) => ({ name: a.name, scheduledTime: a.scheduledTime })) }))
        .catch(fail);
      return true;
    case "geo":
      lookupGeo(msg.ip).then(sendResponse).catch(fail);
      return true; // keeps the channel open for the async answer
    case "snapshot":
      addSnapshots(msg.rows).then(() => sendResponse({ ok: true })).catch(fail);
      return true;
    case "checkWatchlistNow":
      checkWatchlist().then(() => sendResponse({ ok: true })).catch(fail);
      return true;
  }
});

// ---------- OPENING BLOXTRA'S OWN PAGES ----------
// Only "#word" hashes are accepted, e.g. "#features".
function cleanHash(h) {
  return typeof h === "string" && /^#[a-z]{1,20}$/.test(h) ? h : "";
}

// Focuses the page if it is already open, otherwise opens it in a new tab.
async function openExtPage(path, hash) {
  const base = chrome.runtime.getURL(path);
  try {
    const open = await chrome.tabs.query({ url: `${base}*` });
    if (open.length) {
      await chrome.tabs.update(open[0].id, { url: base + hash, active: true });
      await chrome.windows.update(open[0].windowId, { focused: true });
      return;
    }
  } catch (err) {
    /* fall back to a new tab */
  }
  await chrome.tabs.create({ url: base + hash });
}

// ---------- LOCATION LOOKUP ----------
// ip is an address, or "self" for the location of the person using the extension.
async function lookupGeo(ip) {
  const self = ip === "self";
  if (!self && (typeof ip !== "string" || !/^[0-9a-fA-F:.]+$/.test(ip))) {
    return { error: "invalid ip" };
  }
  const key = self ? "self" : ip;
  if (geoCache.has(key)) return geoCache.get(key);

  const res = await fetch(self ? "https://ipwho.is/" : `https://ipwho.is/${encodeURIComponent(ip)}`);
  const d = await res.json();
  if (!d.success) return { error: d.message || "lookup failed" };

  const out = { city: d.city, region: d.region, country: d.country, lat: d.latitude, lon: d.longitude };
  geoCache.set(key, out);
  return out;
}

// ---------- ALARMS ----------
async function syncAlarm(name, enabled, minutes) {
  if (!enabled) {
    await chrome.alarms.clear(name);
    return;
  }
  // Only (re)create when missing or changed, so waking up never delays an alarm.
  const existing = await chrome.alarms.get(name);
  if (!existing || existing.periodInMinutes !== minutes) {
    await chrome.alarms.create(name, { delayInMinutes: 1, periodInMinutes: minutes });
  }
}

async function ensureAlarms() {
  const s = await getSettings();
  await syncAlarm("bx-watchlist", true, s.watchIntervalMin);
  await syncAlarm("bx-history", true, s.historyIntervalMin);
  await syncAlarm("bx-friends", s.friendAlerts || s.friendAlertGames, s.friendAlertIntervalMin);
  await syncAlarm("bx-deals", s.dealFinder, s.dealIntervalMin);
}

const ALARM_SETTINGS = [
  "watchIntervalMin", "historyIntervalMin", "friendAlerts", "friendAlertGames",
  "friendAlertIntervalMin", "dealFinder", "dealIntervalMin",
];
chrome.runtime.onInstalled.addListener((details) => {
  ensureAlarms();
  if (details.reason === "install") openExtPage("pages/launcher.html", "#home").catch(() => {}); // welcome
});
chrome.runtime.onStartup.addListener(ensureAlarms);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && ALARM_SETTINGS.some((k) => k in changes)) ensureAlarms();
});
chrome.alarms.onAlarm.addListener((alarm) => {
  const log = (e) => {
    console.error(BG.tag, e);
    bxLogError(`background: ${alarm.name}`, e);
  };
  if (alarm.name === "bx-watchlist") checkWatchlist().catch(log);
  if (alarm.name === "bx-history") recordHistory().catch(log);
  if (alarm.name === "bx-friends") checkFriends().catch(log);
  if (alarm.name === "bx-deals") checkDeals().catch(log);
});
ensureAlarms();

// ---------- NOTIFICATION CLICKS ----------
chrome.notifications.onClicked.addListener(async (nid) => {
  const [kind, a, b] = nid.split(":");
  let url = null;
  if ((kind === "watch" || kind === "deal") && isId(a)) {
    url = `https://www.roblox.com/catalog/${a}`;
  } else if (kind === "friend" && isId(a)) {
    url = isId(b) && Number(b) > 0 ? `https://www.roblox.com/games/${b}` : `https://www.roblox.com/users/${a}/profile`;
  } else if (kind === "spike" && isId(a)) {
    const { trackedGames = {} } = await chrome.storage.local.get("trackedGames");
    const placeId = trackedGames[a]?.placeId;
    if (Number.isFinite(placeId)) url = `https://www.roblox.com/games/${placeId}`;
  }
  if (url) chrome.tabs.create({ url });
  chrome.notifications.clear(nid);
});

// ---------- PRICES ----------
// Cheapest resale listing right now, or null.
async function fetchLowestResale(assetId) {
  const res = await fetch(`https://economy.roblox.com/v1/assets/${assetId}/resellers?limit=10`);
  if (!res.ok) return null;
  const r = await res.json();
  const prices = (r.data || []).map((x) => x.price).filter((p) => typeof p === "number");
  return prices.length ? Math.min(...prices) : null;
}

// Lowest price you could pay right now: cheapest resale listing for limiteds,
// otherwise the store price. Returns { price: number|null }.
async function fetchWatchPrice(assetId) {
  const dres = await fetch(`https://economy.roblox.com/v2/assets/${assetId}/details`);
  if (!dres.ok) throw new Error(`${dres.status} for details`);
  const d = await dres.json();

  if (d.IsLimited || d.IsLimitedUnique) {
    const low = await fetchLowestResale(assetId);
    if (low !== null) return { price: low };
  }
  return { price: d.IsForSale && typeof d.PriceInRobux === "number" ? d.PriceInRobux : null };
}

// ---------- PRICE ALERTS ----------
async function checkWatchlist() {
  if (running.watch) return;
  running.watch = true;
  try {
    const settings = await getSettings();
    const ids = Object.keys(await getWatchlist());
    const results = {};
    for (const id of ids) {
      try {
        results[id] = await fetchWatchPrice(id);
      } catch (err) {
        console.error(BG.tag, "price check failed", id, err);
      }
      await sleep(BG.watchDelayMs);
    }

    // Re-read so anything you edited while we were fetching is kept.
    const list = await getWatchlist();
    for (const [id, r] of Object.entries(results)) {
      const entry = list[id];
      if (!entry) continue;
      entry.lastChecked = Date.now();
      entry.lastPrice = r.price;
      if (r.price == null) continue; // off sale: keep the alert state as it is
      if (r.price <= entry.target) {
        if (!entry.alerted) {
          entry.alerted = true; // alert once, then again only after the price goes back up
          if (settings.watchNotifications) {
            notify(
              `watch:${id}`,
              "Bloxtra price alert",
              `${entry.name} is now ${r.price.toLocaleString()} R$ (your alert: ${entry.target.toLocaleString()} R$ or less).`
            );
          }
        }
      } else {
        entry.alerted = false;
      }
    }
    await saveWatchlist(list);
  } finally {
    running.watch = false;
  }
}

// ---------- DEAL FINDER (alerts only, never buys) ----------
// Looks at watchlist + recently viewed items for listings well below their recent average price.
async function checkDeals() {
  if (running.deals) return;
  running.deals = true;
  try {
    const s = await getSettings();
    if (!s.dealFinder) return;

    const names = {};
    for (const [id, e] of Object.entries(await getWatchlist())) names[id] = e.name;
    const { recent = [] } = await chrome.storage.local.get("recent");
    for (const r of recent) if (r.type === "item" && isId(r.id)) names[r.id] = names[r.id] || r.name;

    const { dealState = {} } = await chrome.storage.local.get("dealState");
    for (const id of Object.keys(names).slice(0, s.dealMaxItems)) {
      try {
        const rd = await fetch(`https://economy.roblox.com/v1/assets/${id}/resale-data`);
        if (!rd.ok) continue; // not a limited
        const rap = (await rd.json()).recentAveragePrice;
        if (!(rap >= Math.max(1, s.dealMinRap))) continue;
        await sleep(BG.dealDelayMs);
        const low = await fetchLowestResale(id);
        if (low === null) continue;

        const discount = ((rap - low) / rap) * 100;
        if (discount >= s.dealMinDiscount) {
          if (!dealState[id]?.alerted) {
            notify(
              `deal:${id}`,
              "Bloxtra deal",
              `${names[id]}: ${low.toLocaleString()} R$ is ${Math.round(discount)}% below its recent average (${rap.toLocaleString()} R$).`
            );
          }
          dealState[id] = { alerted: true, t: Date.now() };
        } else if (dealState[id]) {
          dealState[id].alerted = false; // re-arm
        }
      } catch (err) {
        console.error(BG.tag, "deal check failed", id, err);
      }
      await sleep(BG.dealDelayMs);
    }
    await chrome.storage.local.set({ dealState });
  } finally {
    running.deals = false;
  }
}

// ---------- FRIEND ALERTS (pinned friends) ----------
let bgCsrf = null;
async function bgPostJson(url, body) {
  const send = () =>
    fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(bgCsrf ? { "X-CSRF-TOKEN": bgCsrf } : {}) },
      body: JSON.stringify(body),
    });
  let res = await send();
  if (res.status === 403 && res.headers.get("x-csrf-token")) {
    bgCsrf = res.headers.get("x-csrf-token");
    res = await send();
  }
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

async function checkFriends() {
  if (running.friends) return;
  running.friends = true;
  try {
    const s = await getSettings();
    if (!s.friendAlerts && !s.friendAlertGames) return;
    const { pinnedFriends = {} } = await chrome.storage.local.get("pinnedFriends");
    const ids = Object.keys(pinnedFriends).filter(isId).map(Number);
    if (!ids.length) return;

    const { userPresences = [] } = await bgPostJson(BG_PRESENCE_URL, { userIds: ids });
    const { friendState = {} } = await chrome.storage.local.get("friendState");
    const next = {};
    for (const p of userPresences) {
      const type = p.userPresenceType || 0;
      const prev = friendState[p.userId];
      next[p.userId] = { type };
      if (!prev) continue; // first time we see this friend: just remember it

      const entry = pinnedFriends[p.userId] || {};
      const name = entry.displayName || entry.name || "Your friend";
      const placeId = Number(p.placeId) > 0 ? Number(p.placeId) : 0;
      const nid = `friend:${p.userId}:${placeId}`;
      if (type === 2 && prev.type !== 2 && s.friendAlertGames) {
        notify(nid, "Bloxtra friend alert", `${name} joined ${p.lastLocation || "a game"}.`);
      } else if (type > 0 && prev.type === 0 && s.friendAlerts) {
        notify(nid, "Bloxtra friend alert", `${name} is now online.`);
      }
    }
    await chrome.storage.local.set({ friendState: next });
  } finally {
    running.friends = false;
  }
}

// ---------- GAME HISTORY ----------
// rows: [{ universeId, name, playing, visits, favs, updated }]
// opts.alerts: also send player spike/drop notifications (used by the background alarm only).
async function addSnapshots(rows, opts = {}) {
  if (!Array.isArray(rows)) return;
  const s = opts.alerts ? await getSettings() : null;
  const { gameHistory = {} } = await chrome.storage.local.get("gameHistory");
  const now = Date.now();

  for (const r of rows) {
    if (!r || !Number.isFinite(r.universeId) || !Number.isFinite(r.playing)) continue;
    const h = gameHistory[r.universeId] || { name: "", points: [], updates: [] };
    h.name = String(r.name || h.name);
    h.updates = h.updates || [];

    // Remember each distinct "last updated" value, to learn how often the game updates.
    if (typeof r.updated === "string" && r.updated.length < 40 && !h.updates.includes(r.updated)) {
      h.updates.push(r.updated);
      if (h.updates.length > BG.updatesMax) h.updates.splice(0, h.updates.length - BG.updatesMax);
    }

    const last = h.points[h.points.length - 1];
    gameHistory[r.universeId] = h;
    if (last && now - last[0] < BG.minSnapshotGapMs) continue; // too close to the last one

    if (s && s.spikeAlerts && last && last[1] >= s.spikeMinPlayers) {
      const change = ((r.playing - last[1]) / last[1]) * 100;
      if (Math.abs(change) >= s.spikePercent) {
        notify(
          `spike:${r.universeId}`,
          "Bloxtra player alert",
          `${h.name}: players ${change > 0 ? "up" : "down"} ${Math.round(Math.abs(change))}% (${last[1].toLocaleString()} to ${r.playing.toLocaleString()}).`
        );
      }
    }

    h.points.push([now, r.playing, Number(r.visits) || 0, Number(r.favs) || 0]);
    if (h.points.length > BG.historyMaxPoints) h.points.splice(0, h.points.length - BG.historyMaxPoints);
  }
  await chrome.storage.local.set({ gameHistory });
}

async function recordHistory() {
  const { trackedGames = {} } = await chrome.storage.local.get("trackedGames");
  const ids = Object.keys(trackedGames).filter(isId);
  if (!ids.length) return;

  const res = await fetch(`https://games.roblox.com/v1/games?universeIds=${ids.join(",")}`);
  if (!res.ok) throw new Error(`${res.status} for game history`);
  const { data } = await res.json();
  await addSnapshots(
    data.map((g) => ({
      universeId: g.id,
      name: g.name,
      playing: g.playing,
      visits: g.visits,
      favs: g.favoritedCount,
      updated: g.updated,
    })),
    { alerts: true }
  );
}
