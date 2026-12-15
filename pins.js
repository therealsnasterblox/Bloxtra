// ---------- CONFIG ----------
const PINS_CONFIG = {
  panelPosition: { top: "80px", left: "16px" },
  width: 300,
  refreshMs: 60000, // live numbers refresh about once a minute
};
const PINS_HOME = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?home\/?$/;
const PINS_STATES = ["Offline", "Online", "In game", "In Studio"];
const PINS_ID = /^\d+$/;

// Live player counts for pinned games, keyed by universe id.
async function pinsLoadGames(games) {
  const ids = [...new Set(Object.values(games).map((g) => g.universeId).filter(Number.isFinite))];
  if (!ids.length) return new Map();
  const { data } = await getJson(`https://games.roblox.com/v1/games?universeIds=${ids.join(",")}`);
  return new Map(data.map((g) => [g.id, g]));
}

// Presence for pinned friends, keyed by user id.
async function pinsLoadPresence(friends) {
  const ids = Object.keys(friends).filter((id) => PINS_ID.test(id)).map(Number);
  if (!ids.length) return new Map();
  const { userPresences } = await postJson("https://presence.roblox.com/v1/presence/users", { userIds: ids });
  return new Map((userPresences || []).map((p) => [p.userId, p]));
}

function pinsHeading(text) {
  const h = document.createElement("div");
  h.textContent = text;
  Object.assign(h.style, { fontSize: "11px", opacity: ".7", letterSpacing: ".5px", margin: "8px 0 2px", textTransform: "uppercase" });
  return h;
}

function pinsRow(linkText, href, detail, extra) {
  const row = document.createElement("div");
  Object.assign(row.style, { borderTop: "1px solid #3a3d44", padding: "6px 0" });
  const a = document.createElement("a");
  a.href = href;
  a.textContent = linkText;
  a.style.color = "inherit";
  a.style.fontWeight = "bold";
  const d = document.createElement("div");
  d.style.opacity = ".85";
  d.textContent = detail;
  row.append(a, d);
  if (extra) row.append(...extra);
  return row;
}

BX_FEATURES.push({
  id: "pins",
  match: () => true, // the page check happens in run() because it depends on a setting
  async run(settings, ctx) {
    if (!settings.showPinsPanel) return;
    if (!settings.pinsEverywhere && !PINS_HOME.test(location.pathname)) return;

    const panel = await createPanel("bloxtra-pins", "Pins", PINS_CONFIG.panelPosition, settings, PINS_CONFIG.width);
    const list = document.createElement("div");
    let loading = false;

    const unpin = (key, id) =>
      makeButton("Unpin", async () => {
        await bxTogglePin(key, id, null);
        load();
      });

    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const games = await bxGetLocal("pinnedGames");
        const friends = await bxGetLocal("pinnedFriends");
        const gameIds = Object.keys(games).filter((id) => PINS_ID.test(id));
        const friendIds = Object.keys(friends).filter((id) => PINS_ID.test(id));

        let live = new Map();
        let presence = new Map();
        try { live = await pinsLoadGames(games); } catch (err) { console.error(BX.tag, "pinned games failed", err); }
        try { presence = await pinsLoadPresence(friends); } catch (err) { console.error(BX.tag, "pinned friends failed", err); }

        list.textContent = "";
        if (!gameIds.length && !friendIds.length) {
          list.append(makeNote("Nothing pinned yet. Pin games on a game page, and friends on a profile or the Friends panel."));
          return;
        }

        if (gameIds.length) list.append(pinsHeading("Pinned games"));
        for (const id of gameIds) {
          const g = games[id];
          const info = live.get(g.universeId);
          const detail = info ? `${fmt(info.playing)} playing · ${fmt(info.favoritedCount)} favorites` : "Live numbers unavailable";
          list.append(pinsRow(g.name, `https://www.roblox.com/games/${id}`, detail, [unpin("pinnedGames", id)]));
        }

        if (friendIds.length) list.append(pinsHeading("Pinned friends"));
        for (const id of friendIds) {
          const f = friends[id];
          const p = presence.get(Number(id));
          const type = p?.userPresenceType ?? 0;
          let detail = PINS_STATES[type] || "Offline";
          if (type === 2) detail = `In game: ${p.lastLocation || "a game"}`;
          else if (type === 0 && p?.lastOnline) detail = `Offline · ${timeAgo(p.lastOnline)}`;
          const extra = [];
          if (type === 2 && p.placeId && p.gameId) {
            // gameJoin() comes from game.js
            extra.push(makeButton("Join", () => gameJoin(p.placeId, p.gameId)));
          }
          extra.push(unpin("pinnedFriends", id));
          list.append(pinsRow(f.displayName || f.name, `https://www.roblox.com/users/${id}/profile`, detail, extra));
        }
      } finally {
        loading = false;
      }
    };

    panel.body.append(makeButton("Refresh", load), list);
    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
    await load();

    const timer = setInterval(() => {
      if (!panel.el.isConnected) clearInterval(timer);
      else load();
    }, PINS_CONFIG.refreshMs);
  },
});
