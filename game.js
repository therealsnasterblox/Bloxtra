// ---------- CONFIG (easy to tweak) ----------
const GAME_CONFIG = {
  panelPosition: { bottom: "16px", right: "16px" },
  serverFetchLimit: 100,    // Roblox allows 10, 25, 50, 100
  minPlayersForSmallest: 1, // skip empty servers when picking "smallest"
  regionDelayMs: 500,       // pause between region checks (avoids rate limits)
  closeEnoughKm: 150,       // "Join closest" stops searching once a server is this near
  hopMaxChecks: 5,          // "Hop" region checks before giving up (only with a blacklist)
  hopMemory: 30,            // servers remembered per game so "Hop" avoids repeats
  maxTrackedGames: 20,
  extrasShown: 5,           // badges / game passes listed under "More info"
};
const GAME_PATH = bxPath("games");
const gameRegionCache = new Map(); // server id -> { label, lat, lon }
let gameUserGeo = null;            // your own approximate location
let gameHistoryRange = "24h";      // "24h", "7d" or "all"

// ---------- DATA ----------
async function gameLoadInfo(placeId) {
  const { universeId } = await getJson(
    `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
  );
  const { data } = await getJson(
    `https://games.roblox.com/v1/games?universeIds=${universeId}`
  );
  return { game: data[0], universeId };
}

async function gameLoadVotes(universeId) {
  try {
    const { data } = await getJson(
      `https://games.roblox.com/v1/games/votes?universeIds=${universeId}`
    );
    return data[0] || null;
  } catch (err) {
    console.error(BX.tag, "votes failed", err);
    return null;
  }
}

async function gameFetchServers(placeId) {
  const { data } = await getJson(
    `https://games.roblox.com/v1/games/${placeId}/servers/Public?sortOrder=Asc&limit=${GAME_CONFIG.serverFetchLimit}`
  );
  return data.filter((s) => s.playing < s.maxPlayers); // only servers with room
}

// Also used by friends.js and pins.js to join a server.
function gameJoin(placeId, jobId) {
  location.href = `roblox://experiences/start?placeId=${placeId}&gameInstanceId=${jobId}`;
}

// ---------- REGION ----------
// Region = ask Roblox for the server's address, then geolocate that IP.
// This uses an unofficial endpoint, so it is the first thing to check if it breaks.
async function gameLookupRegion(placeId, jobId) {
  if (gameRegionCache.has(jobId)) return gameRegionCache.get(jobId);

  const join = await postJson("https://gamejoin.roblox.com/v1/join-game-instance", {
    placeId: Number(placeId),
    isTeleport: false,
    gameId: jobId,
    gameJoinAttemptId: crypto.randomUUID(),
  });
  const script = join.joinScript;
  const ip = script?.UdmuxEndpoints?.[0]?.Address || script?.MachineAddress;
  if (!ip) throw new Error("no server address returned");

  const geo = await chrome.runtime.sendMessage({ type: "geo", ip });
  if (!geo || geo.error) throw new Error(geo?.error || "geo lookup failed");

  const result = {
    label: [geo.city, geo.country].filter(Boolean).join(", ") || "Unknown",
    lat: geo.lat,
    lon: geo.lon,
  };
  gameRegionCache.set(jobId, result);
  return result;
}

async function gameGetUserGeo() {
  if (gameUserGeo) return gameUserGeo;
  const geo = await chrome.runtime.sendMessage({ type: "geo", ip: "self" });
  if (!geo || geo.error) throw new Error(geo?.error || "could not find your location");
  gameUserGeo = geo;
  return geo;
}

function gameDistanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function gameRegionText(r) {
  let text = `Region: ${r.label}`;
  if (gameUserGeo && typeof r.lat === "number" && typeof r.lon === "number") {
    text += ` (~${fmt(Math.round(gameDistanceKm(gameUserGeo, r)))} km away)`;
  }
  return text;
}

// "Singapore, Mumbai" -> ["singapore", "mumbai"]
function gameBlacklist(settings) {
  return String(settings.regionBlacklist || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function gameIsBlacklisted(label, settings) {
  const l = String(label).toLowerCase();
  return gameBlacklist(settings).some((term) => l.includes(term));
}

async function gameRememberBest(placeId, label) {
  const { bestRegions = {} } = await chrome.storage.local.get("bestRegions");
  bestRegions[placeId] = label;
  const keys = Object.keys(bestRegions);
  if (keys.length > 100) delete bestRegions[keys[0]];
  await chrome.storage.local.set({ bestRegions });
}

// ---------- JOINING ----------
async function gameHandleJoin(mode, placeId, status) {
  status.textContent = "Finding servers...";
  try {
    const servers = await gameFetchServers(placeId);
    if (!servers.length) {
      status.textContent = "No open servers found.";
      return;
    }
    const pick =
      mode === "smallest"
        ? servers.find((s) => s.playing >= GAME_CONFIG.minPlayersForSmallest) || servers[0]
        : servers[Math.floor(Math.random() * servers.length)];
    status.textContent = `Joining server (${pick.playing}/${pick.maxPlayers})...`;
    gameJoin(placeId, pick.id);
  } catch (err) {
    status.textContent = "Couldn't load servers (try again in a moment).";
    console.error(BX.tag, err);
  }
}

// Joins a random server you haven't been sent to recently, skipping blacklisted regions.
async function gameHop(placeId, settings, status) {
  try {
    status.textContent = "Finding a different server...";
    const servers = await gameFetchServers(placeId);
    if (!servers.length) {
      status.textContent = "No open servers found.";
      return;
    }
    const { recentServers = {} } = await chrome.storage.local.get("recentServers");
    const seen = new Set(recentServers[placeId] || []);
    let pool = servers.filter((s) => !seen.has(s.id));
    if (!pool.length) pool = servers; // you've been everywhere: allow repeats
    pool = pool.slice().sort(() => Math.random() - 0.5);

    const useBlacklist = settings.showRegion && gameBlacklist(settings).length > 0;
    let pick = null;
    if (!useBlacklist) {
      pick = pool[0];
    } else {
      for (const s of pool.slice(0, GAME_CONFIG.hopMaxChecks)) {
        status.textContent = "Checking server region...";
        try {
          const r = await gameLookupRegion(placeId, s.id);
          if (!gameIsBlacklisted(r.label, settings)) {
            pick = s;
            break;
          }
        } catch (err) {
          console.error(BX.tag, err);
          if (String(err.message).startsWith("429")) break;
        }
        await sleep(GAME_CONFIG.regionDelayMs);
      }
    }
    if (!pick) {
      status.textContent = "No server outside your blacklist found. Try again in a moment.";
      return;
    }
    recentServers[placeId] = [pick.id, ...(recentServers[placeId] || [])].slice(0, GAME_CONFIG.hopMemory);
    await chrome.storage.local.set({ recentServers });
    status.textContent = `Hopping to a server (${pick.playing}/${pick.maxPlayers})...`;
    gameJoin(placeId, pick.id);
  } catch (err) {
    status.textContent = "Couldn't hop (try again in a moment).";
    console.error(BX.tag, err);
  }
}

// Checks a sample of servers and joins the one nearest to you.
async function gameJoinClosest(placeId, settings, status) {
  try {
    status.textContent = "Finding your location...";
    const me = await gameGetUserGeo();
    const servers = await gameFetchServers(placeId);
    if (!servers.length) {
      status.textContent = "No open servers found.";
      return;
    }
    const sample = servers
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, settings.closestSampleSize);

    let best = null;
    for (let i = 0; i < sample.length; i++) {
      status.textContent = `Checking server ${i + 1} of ${sample.length}...`;
      try {
        const r = await gameLookupRegion(placeId, sample[i].id);
        const usable =
          typeof r.lat === "number" && typeof r.lon === "number" && !gameIsBlacklisted(r.label, settings);
        if (usable) {
          const km = gameDistanceKm(me, r);
          if (!best || km < best.km) best = { server: sample[i], km, label: r.label };
          if (km <= GAME_CONFIG.closeEnoughKm) break; // close enough, stop early
        }
      } catch (err) {
        console.error(BX.tag, err);
        if (String(err.message).startsWith("429")) break; // rate limited
      }
      await sleep(GAME_CONFIG.regionDelayMs);
    }

    if (!best) {
      status.textContent = "Couldn't find a usable server (try again in a minute).";
      return;
    }
    await gameRememberBest(placeId, best.label);
    status.textContent = `Closest: ${best.label} (~${fmt(Math.round(best.km))} km). Joining...`;
    gameJoin(placeId, best.server.id);
  } catch (err) {
    status.textContent = "Couldn't find the closest server.";
    console.error(BX.tag, err);
  }
}

// ---------- SERVER LIST ----------
function gameBuildServerList(placeId, servers, settings, status) {
  const box = document.createElement("div");
  box.style.marginTop = "8px";
  const rows = []; // { row, region } where region is the lowercase label once known
  const checks = [];
  let filterInput = null;

  const applyFilter = () => {
    const q = filterInput ? filterInput.value.trim().toLowerCase() : "";
    for (const r of rows) {
      r.row.style.display = q && r.region && !r.region.includes(q) ? "none" : "";
    }
  };

  for (const s of servers.slice(0, settings.serverListSize)) {
    const row = document.createElement("div");
    Object.assign(row.style, { borderTop: "1px solid #3a3d44", padding: "6px 0" });
    const entry = { row, region: "" };
    rows.push(entry);

    const bits = [`${s.playing}/${s.maxPlayers} players`];
    if (settings.showServerPing && typeof s.ping === "number") bits.push(`ping ${Math.round(s.ping)} ms`);
    if (settings.showServerPing && typeof s.fps === "number") bits.push(`${Math.round(s.fps)} fps`);
    const info = document.createElement("div");
    info.textContent = bits.join(" · ");
    row.append(info);

    const region = document.createElement("div");
    region.style.opacity = ".8";
    const showRegion = (r) => {
      const blocked = gameIsBlacklisted(r.label, settings);
      region.textContent = (blocked ? "⛔ " : "") + gameRegionText(r);
      row.style.opacity = blocked ? ".5" : "";
      entry.region = r.label.toLowerCase();
      applyFilter();
    };
    if (gameRegionCache.has(s.id)) showRegion(gameRegionCache.get(s.id));

    // returns "ok", "fail" or "rate" (rate limited)
    const check = async () => {
      region.textContent = "Region: checking...";
      try {
        await gameGetUserGeo().catch(() => null); // only used for the distance text
        showRegion(await gameLookupRegion(placeId, s.id));
        return "ok";
      } catch (err) {
        region.textContent = "Region: unavailable";
        console.error(BX.tag, err);
        return String(err.message).startsWith("429") ? "rate" : "fail";
      }
    };

    row.append(region, makeButton("Join", () => gameJoin(placeId, s.id)));
    if (settings.showRegion) {
      row.append(makeButton("Region", check));
      checks.push(check);
    }
    box.append(row);
  }

  if (settings.showRegion && checks.length) {
    filterInput = makeInput("text", "Filter by region (e.g. Frankfurt)");
    filterInput.addEventListener("input", applyFilter);
    box.prepend(filterInput);
    box.prepend(
      makeButton("Check all regions", async () => {
        status.textContent = "Checking regions...";
        for (const check of checks) {
          if ((await check()) === "rate") {
            status.textContent = "Rate limited. Wait a minute and try again.";
            return;
          }
          await sleep(GAME_CONFIG.regionDelayMs);
        }
        status.textContent = "Done.";
      })
    );
  }
  return box;
}

// ---------- FRIENDS HERE ----------
// Lists friends who are in this game right now. friendsLoad() comes from friends.js.
async function gameFriendsHere(placeId, box, status) {
  box.textContent = "";
  status.textContent = "Checking your friends...";
  try {
    const friends = await friendsLoad();
    const here = friends.filter(
      (f) =>
        f.p &&
        f.p.userPresenceType === 2 &&
        (String(f.p.placeId) === String(placeId) || String(f.p.rootPlaceId) === String(placeId))
    );
    status.textContent = "";
    if (!here.length) {
      box.append(makeNote("None of your friends are in this game right now."));
      return;
    }
    for (const f of here) {
      const row = document.createElement("div");
      Object.assign(row.style, { borderTop: "1px solid #3a3d44", padding: "6px 0" });
      row.append(makeRow("Friend", `${f.displayName} (@${f.name})`));
      if (f.p.gameId) row.append(makeButton("Join", () => gameJoin(f.p.placeId || placeId, f.p.gameId)));
      box.append(row);
    }
  } catch (err) {
    status.textContent = "Couldn't load friends. Are you logged in?";
    console.error(BX.tag, err);
  }
}

// ---------- MORE INFO (badges, game passes, updates) ----------
async function gameLoadExtras(universeId) {
  const [badges, passes] = await Promise.all([
    getJson(`https://badges.roblox.com/v1/universes/${universeId}/badges?limit=100&sortOrder=Asc`).catch(() => null),
    getJson(`https://games.roblox.com/v1/games/${universeId}/game-passes?limit=100&sortOrder=Asc`).catch(() => null),
  ]);
  return { badges: badges?.data || [], passes: passes?.data || [] };
}

// Roblox's own rarity number (can be a fraction or a percent, and is often 0).
function gameBadgePercent(b) {
  const r = Number(b.statistics?.winRatePercentage) || 0;
  return r <= 1 ? r * 100 : r;
}

async function gameRenderExtras(box, universeId, game) {
  box.textContent = "";
  box.append(makeNote("Loading..."));
  const extras = await gameLoadExtras(universeId);
  const { gameHistory } = await chrome.storage.local.get("gameHistory");
  box.textContent = "";

  box.append(makeRow("Last update", `${fmtDate(game.updated)} (${timeAgo(game.updated)})`));
  const stamps = (gameHistory?.[universeId]?.updates || [])
    .map((u) => Date.parse(u))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  if (stamps.length >= 2) {
    const days = (stamps[stamps.length - 1] - stamps[0]) / 86400000 / (stamps.length - 1);
    box.append(makeRow("Update rhythm", `${stamps.length} updates seen, about every ${days.toFixed(1)} days`));
  } else {
    box.append(makeNote("Track this game's history to learn how often it updates."));
  }

  const { badges, passes } = extras;
  box.append(makeRow("Badges", fmt(badges.length)));
  const rated = badges.filter((b) => gameBadgePercent(b) > 0).sort((a, b) => gameBadgePercent(a) - gameBadgePercent(b));
  const shown = rated.length ? rated : badges.slice().sort((a, b) => (b.statistics?.awardedCount || 0) - (a.statistics?.awardedCount || 0));
  if (!rated.length && badges.length) box.append(makeNote("Roblox reports no rarity right now, so these are the most earned:"));
  for (const b of shown.slice(0, GAME_CONFIG.extrasShown)) {
    const pct = gameBadgePercent(b);
    const earned = `${fmt(b.statistics?.awardedCount || 0)} earned`;
    box.append(makeRow(`  ${String(b.name).slice(0, 28)}`, pct > 0 ? `${pct.toFixed(1)}% · ${earned}` : earned));
  }

  const priced = passes.filter((p) => typeof p.price === "number").sort((a, b) => a.price - b.price);
  box.append(makeRow("Game passes", `${fmt(passes.length)} (${fmt(priced.length)} for sale)`));
  for (const p of priced.slice(0, GAME_CONFIG.extrasShown)) {
    box.append(makeRow(`  ${String(p.name).slice(0, 28)}`, `${fmt(p.price)} R$`));
  }
}

// ---------- PLAYER HISTORY ----------
async function gameLoadTracked() {
  const { trackedGames } = await chrome.storage.local.get("trackedGames");
  return trackedGames || {};
}

// Asks the background worker to store one data point (it ignores near-duplicates).
async function gameSnapshot(universeId, game) {
  try {
    await chrome.runtime.sendMessage({
      type: "snapshot",
      rows: [{
        universeId,
        name: game.name,
        playing: game.playing,
        visits: game.visits,
        favs: game.favoritedCount,
        updated: game.updated,
      }],
    });
  } catch (err) {
    console.error(BX.tag, "snapshot failed", err);
  }
}

function gameBusiestHour(points) {
  const sums = Array(24).fill(0);
  const counts = Array(24).fill(0);
  for (const p of points) {
    const h = new Date(p.t).getHours();
    sums[h] += p.v;
    counts[h]++;
  }
  let best = null;
  for (let h = 0; h < 24; h++) {
    if (!counts[h]) continue;
    const avg = sums[h] / counts[h];
    if (!best || avg > best.avg) best = { hour: h, avg };
  }
  return best;
}

async function gameRenderHistory(box, universeId, game, status) {
  box.textContent = "";
  const tracked = await gameLoadTracked();

  if (!tracked[universeId]) {
    box.append(
      makeButton("Track player history", async () => {
        const t = await gameLoadTracked();
        if (Object.keys(t).length >= GAME_CONFIG.maxTrackedGames) {
          status.textContent = `You can track up to ${GAME_CONFIG.maxTrackedGames} games.`;
          return;
        }
        t[universeId] = { name: game.name, placeId: game.rootPlaceId || null, added: Date.now() };
        await chrome.storage.local.set({ trackedGames: t });
        await gameSnapshot(universeId, game);
        status.textContent = "Tracking started. The graph fills in over time.";
        gameRenderHistory(box, universeId, game, status);
      })
    );
    return;
  }

  const { gameHistory } = await chrome.storage.local.get("gameHistory");
  const all = (gameHistory?.[universeId]?.points || []).map((p) => ({ t: p[0], v: p[1] }));
  const spans = { "24h": 86400000, "7d": 604800000, all: Infinity };
  const cutoff = Date.now() - spans[gameHistoryRange];
  const pts = all.filter((p) => p.t >= cutoff);

  box.append(makeRow("Player history", `${fmt(all.length)} snapshots`));
  if (pts.length >= 2) {
    const vals = pts.map((p) => p.v);
    box.append(
      makeLineChart(
        pts,
        `Peak ${fmt(Math.max(...vals))} · Low ${fmt(Math.min(...vals))} · Now ${fmt(vals[vals.length - 1])}`
      )
    );
    if (all[all.length - 1].t - all[0].t >= 86400000) {
      const b = gameBusiestHour(all);
      if (b) box.append(makeRow("Busiest hour", `${String(b.hour).padStart(2, "0")}:00 (avg ${fmt(Math.round(b.avg))})`));
    }
  } else {
    box.append(makeNote("Not enough data in this range yet. Snapshots are saved in the background."));
  }

  for (const [key, label] of [["24h", "24h"], ["7d", "7 days"], ["all", "All"]]) {
    box.append(
      makeButton(label, () => {
        gameHistoryRange = key;
        gameRenderHistory(box, universeId, game, status);
      })
    );
  }
  box.append(
    makeButton("Stop tracking", async () => {
      const t = await gameLoadTracked();
      delete t[universeId];
      await chrome.storage.local.set({ trackedGames: t });
      gameRenderHistory(box, universeId, game, status);
    })
  );
}

// ---------- PAGE ----------
BX_FEATURES.push({
  id: "game",
  match: (path) => GAME_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showGamePanel) return;
    const placeId = location.pathname.match(GAME_PATH)[1];

    const { game, universeId } = await gameLoadInfo(placeId);
    const votes = settings.showLikeRatio ? await gameLoadVotes(universeId) : null;
    const panel = await createPanel("bloxtra-game", "Game", GAME_CONFIG.panelPosition, settings);
    bxRecordRecent("game", placeId, game.name, settings);

    const title = document.createElement("b");
    title.textContent = game.name;
    panel.body.append(title);
    panel.body.append(makeRow("Playing", fmt(game.playing)));
    panel.body.append(makeRow("Visits", fmt(game.visits)));
    panel.body.append(makeRow("Favorites", fmt(game.favoritedCount)));
    panel.body.append(makeRow("Max players", game.maxPlayers));

    if (votes) {
      const total = votes.upVotes + votes.downVotes;
      panel.body.append(
        makeRow("Like ratio", total ? `${((votes.upVotes / total) * 100).toFixed(1)}% (${fmt(total)} votes)` : "n/a")
      );
    }
    panel.body.append(makeRow("Created", fmtDate(game.created)));
    panel.body.append(makeRow("Updated", fmtDate(game.updated)));

    const { bestRegions = {} } = await chrome.storage.local.get("bestRegions");
    if (settings.showRegion && bestRegions[placeId]) {
      panel.body.append(makeRow("Your best region", bestRegions[placeId]));
    }

    const status = makeStatus();
    const listBox = document.createElement("div");
    const friendsBox = document.createElement("div");
    const extrasBox = document.createElement("div");

    // Pin / copy
    const pinned = await bxGetLocal("pinnedGames");
    const pinBtn = makeButton(pinned[placeId] ? "Unpin game" : "Pin game", async () => {
      try {
        const now = await bxTogglePin("pinnedGames", placeId, { name: game.name, universeId, added: Date.now() });
        pinBtn.textContent = now ? "Unpin game" : "Pin game";
        status.textContent = now ? "Pinned. It shows in your Pins panel." : "Unpinned.";
      } catch {
        status.textContent = "You can pin up to 30 games.";
      }
    });
    panel.body.append(pinBtn);
    if (settings.showCopyButtons) {
      panel.body.append(
        makeButton("Copy Place ID", () => copyText(placeId, status, "Place ID")),
        makeButton("Copy Universe ID", () => copyText(universeId, status, "Universe ID"))
      );
    }

    // Servers
    if (settings.showServerTools) {
      panel.body.append(
        makeButton("Smallest server", () => gameHandleJoin("smallest", placeId, status)),
        makeButton("Random server", () => gameHandleJoin("random", placeId, status)),
        makeButton("Hop", () => gameHop(placeId, settings, status))
      );
      if (settings.showRegion) {
        panel.body.append(makeButton("Join closest", () => gameJoinClosest(placeId, settings, status)));
      }
      panel.body.append(
        makeButton("Server list", async () => {
          if (listBox.childElementCount) {
            listBox.textContent = ""; // click again to hide
            return;
          }
          status.textContent = "Loading servers...";
          try {
            const servers = await gameFetchServers(placeId);
            if (!servers.length) {
              status.textContent = "No open servers found.";
              return;
            }
            listBox.append(gameBuildServerList(placeId, servers, settings, status));
            status.textContent = "";
          } catch (err) {
            status.textContent = "Couldn't load servers (try again in a moment).";
            console.error(BX.tag, err);
          }
        })
      );
    }
    if (settings.showFriendsHere) {
      panel.body.append(makeButton("Friends here", () => gameFriendsHere(placeId, friendsBox, status)));
    }
    if (settings.showGameExtras) {
      panel.body.append(
        makeButton("More info", () => {
          if (extrasBox.childElementCount) extrasBox.textContent = ""; // click again to hide
          else gameRenderExtras(extrasBox, universeId, game);
        })
      );
    }
    panel.body.append(status, listBox, friendsBox, extrasBox);

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);

    if (settings.showHistory) {
      const historyBox = document.createElement("div");
      historyBox.style.marginTop = "8px";
      panel.body.append(historyBox);
      const tracked = await gameLoadTracked();
      if (tracked[universeId]) await gameSnapshot(universeId, game); // record this visit
      await gameRenderHistory(historyBox, universeId, game, status);
    }
  },
});
