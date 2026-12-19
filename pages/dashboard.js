// Creator dashboard: live numbers for the games you make.
const DASH = {
  refreshMs: 60000,
  maxGames: 50,
  chartWindowMs: 7 * 86400000, // history graph covers the last 7 days
};

const dashGames = document.getElementById("games");
const dashStatus = document.getElementById("status");
const dashTotals = document.getElementById("totals");
const dashIdInput = document.getElementById("userId");

// The saved ID wins; otherwise ask Roblox who is logged in.
async function dashFindUserId() {
  const { dashboardUserId } = await chrome.storage.local.get("dashboardUserId");
  if (dashboardUserId) return String(dashboardUserId);
  try {
    const me = await getJson("https://users.roblox.com/v1/users/authenticated");
    return String(me.id);
  } catch {
    return null;
  }
}

async function dashLoad(userId) {
  const list = await getJson(`https://games.roblox.com/v2/users/${userId}/games?limit=${DASH.maxGames}&sortOrder=Desc`);
  const games = list.data || [];
  if (!games.length) return [];

  const ids = games.map((g) => g.id).join(",");
  const [details, votes] = await Promise.all([
    getJson(`https://games.roblox.com/v1/games?universeIds=${ids}`),
    getJson(`https://games.roblox.com/v1/games/votes?universeIds=${ids}`).catch(() => ({ data: [] })),
  ]);
  const byId = new Map(details.data.map((d) => [d.id, d]));
  const voteById = new Map((votes.data || []).map((v) => [v.id, v]));
  return games.map((g) => ({ base: g, info: byId.get(g.id) || null, votes: voteById.get(g.id) || null }));
}

function dashCard(entry, tracked, history, redraw) {
  const { base, info, votes } = entry;
  const card = document.createElement("div");
  card.className = "game-card";

  const title = document.createElement("h2");
  const link = document.createElement("a");
  link.textContent = base.name;
  if (base.rootPlace?.id) link.href = `https://www.roblox.com/games/${base.rootPlace.id}`;
  link.target = "_blank";
  link.rel = "noopener";
  title.append(link);
  card.append(title);

  if (info) {
    card.append(makeRow("Playing", fmt(info.playing)));
    card.append(makeRow("Visits", fmt(info.visits)));
    card.append(makeRow("Favorites", fmt(info.favoritedCount)));
    card.append(makeRow("Updated", `${fmtDate(info.updated)} (${timeAgo(info.updated)})`));
  } else {
    card.append(makeNote("Live numbers unavailable."));
  }
  if (votes) {
    const total = votes.upVotes + votes.downVotes;
    if (total) card.append(makeRow("Like ratio", `${((votes.upVotes / total) * 100).toFixed(1)}% (${fmt(total)} votes)`));
  }

  const isTracked = !!tracked[base.id];
  if (isTracked) {
    const cutoff = Date.now() - DASH.chartWindowMs;
    const pts = (history[base.id]?.points || []).map((p) => ({ t: p[0], v: p[1] })).filter((p) => p.t >= cutoff);
    if (pts.length >= 2) {
      const vals = pts.map((p) => p.v);
      card.append(makeLineChart(pts, `Last 7 days · Peak ${fmt(Math.max(...vals))} · Low ${fmt(Math.min(...vals))}`));
    } else {
      card.append(makeNote("Tracked. The graph appears after a few snapshots."));
    }
  }

  card.append(
    makeButton(isTracked ? "Stop tracking" : "Track history + alerts", async () => {
      const { trackedGames = {} } = await chrome.storage.local.get("trackedGames");
      if (isTracked) {
        delete trackedGames[base.id];
      } else {
        trackedGames[base.id] = { name: base.name, placeId: base.rootPlace?.id ?? null, added: Date.now() };
      }
      await chrome.storage.local.set({ trackedGames });
      if (!isTracked && info) {
        await chrome.runtime.sendMessage({
          type: "snapshot",
          rows: [{ universeId: base.id, name: base.name, playing: info.playing, visits: info.visits, favs: info.favoritedCount, updated: info.updated }],
        });
      }
      redraw();
    })
  );
  return card;
}

let dashBusy = false;
async function dashRefresh() {
  if (dashBusy) return;
  dashBusy = true;
  try {
    dashStatus.textContent = "Loading...";
    const userId = await dashFindUserId();
    if (!userId) {
      dashStatus.textContent = "Couldn't tell who you are. Type your user ID above (the number in your profile link).";
      return;
    }
    dashIdInput.placeholder = `using user ${userId}`;
    const entries = await dashLoad(userId);
    const { trackedGames = {}, gameHistory = {} } = await chrome.storage.local.get(["trackedGames", "gameHistory"]);

    dashGames.textContent = "";
    for (const e of entries) dashGames.append(dashCard(e, trackedGames, gameHistory, dashRefresh));

    const playing = entries.reduce((n, e) => n + (e.info?.playing || 0), 0);
    const visits = entries.reduce((n, e) => n + (e.info?.visits || 0), 0);
    dashTotals.textContent = entries.length ? `${entries.length} games · ${fmt(playing)} playing now · ${fmt(visits)} total visits` : "";
    dashStatus.textContent = entries.length ? `Updated ${new Date().toLocaleTimeString()}` : "No public games found for this user.";
  } catch (err) {
    console.error(BX.tag, err);
    dashStatus.textContent = "Couldn't load your games. Check the user ID, or try again in a moment.";
  } finally {
    dashBusy = false;
  }
}

document.getElementById("refresh").addEventListener("click", dashRefresh);
document.getElementById("useId").addEventListener("click", async () => {
  const v = dashIdInput.value.trim();
  if (!/^\d+$/.test(v)) {
    dashStatus.textContent = "A user ID is just a number.";
    return;
  }
  await chrome.storage.local.set({ dashboardUserId: v });
  dashIdInput.value = "";
  dashRefresh();
});
document.getElementById("useMe").addEventListener("click", async () => {
  await chrome.storage.local.remove("dashboardUserId");
  dashRefresh();
});

getSettings().then((s) => {
  if (/^#[0-9a-fA-F]{6}$/.test(s.accentColor)) document.documentElement.style.setProperty("--bx-accent", s.accentColor);
});
dashRefresh();
setInterval(dashRefresh, DASH.refreshMs);
