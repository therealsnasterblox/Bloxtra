// ---------- CONFIG ----------
const FRIENDS_CONFIG = {
  panelPosition: { top: "80px", right: "16px" },
  width: 330,
  presenceChunk: 50, // user ids per presence request
};
// Matches /users/friends and /friends (with an optional language prefix)
const FRIENDS_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?(?:users\/friends|friends)(?:\/|$)/;

// Also used by game.js ("Friends here"). Returns friends with their presence.
async function friendsLoad() {
  const me = await getJson("https://users.roblox.com/v1/users/authenticated");
  const { data } = await getJson(`https://friends.roblox.com/v1/users/${me.id}/friends`);

  const presences = new Map();
  const ids = data.map((f) => f.id);
  for (let i = 0; i < ids.length; i += FRIENDS_CONFIG.presenceChunk) {
    const { userPresences } = await postJson("https://presence.roblox.com/v1/presence/users", {
      userIds: ids.slice(i, i + FRIENDS_CONFIG.presenceChunk),
    });
    for (const p of userPresences || []) presences.set(p.userId, p);
  }
  return data.map((f) => ({
    id: f.id,
    name: f.name,
    displayName: f.displayName || f.name,
    p: presences.get(f.id) || null,
  }));
}

function friendsType(f) {
  return f.p?.userPresenceType ?? 0;
}

// Pinned friends always come first; the sort mode orders everyone within that.
function friendsSort(list, mode, pinned = new Set()) {
  const last = (f) => (f.p?.lastOnline ? new Date(f.p.lastOnline).getTime() : 0);
  const rank = (f) => {
    const t = friendsType(f);
    return t === 2 ? 0 : t > 0 ? 1 : 2; // in game, online/studio, offline
  };
  const copy = list.slice();
  if (mode === "name") {
    copy.sort((a, b) => a.displayName.localeCompare(b.displayName));
  } else if (mode === "ingame") {
    copy.sort((a, b) => rank(a) - rank(b) || last(b) - last(a));
  } else {
    // last online: anyone online first, then most recent
    copy.sort((a, b) => (friendsType(b) > 0) - (friendsType(a) > 0) || last(b) - last(a));
  }
  const pin = (f) => (pinned.has(String(f.id)) ? 0 : 1);
  return copy.sort((a, b) => pin(a) - pin(b)); // sort is stable
}

function friendsStatus(f) {
  const t = friendsType(f);
  if (t === 2) return `In game: ${f.p.lastLocation || "a game"}`;
  if (t === 3) return "In Studio";
  if (t === 1) return "Online";
  return f.p?.lastOnline ? `Offline · ${timeAgo(f.p.lastOnline)}` : "Offline";
}

function friendsRow(f, isPinned, onTogglePin) {
  const row = document.createElement("div");
  Object.assign(row.style, { borderTop: "1px solid #3a3d44", padding: "6px 0" });

  const name = document.createElement("div");
  const link = document.createElement("a");
  link.href = `https://www.roblox.com/users/${f.id}/profile`;
  link.style.color = "inherit";
  const strong = document.createElement("b");
  strong.textContent = (isPinned ? "★ " : "") + f.displayName;
  link.append(strong);
  const handle = document.createElement("span");
  handle.textContent = ` @${f.name}`;
  handle.style.opacity = ".6";
  name.append(link, handle);

  const stat = document.createElement("div");
  stat.style.opacity = ".85";
  stat.textContent = friendsStatus(f);
  row.append(name, stat);

  const p = f.p;
  if (p && p.userPresenceType === 2 && p.placeId && p.gameId) {
    // gameJoin() comes from game.js
    row.append(makeButton("Join", () => gameJoin(p.placeId, p.gameId)));
  }
  row.append(makeButton(isPinned ? "Unpin" : "Pin", onTogglePin));
  return row;
}

BX_FEATURES.push({
  id: "friends",
  match: (path) => FRIENDS_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showFriendsPanel) return;
    const panel = await createPanel(
      "bloxtra-friends",
      "Friends",
      FRIENDS_CONFIG.panelPosition,
      settings,
      FRIENDS_CONFIG.width
    );

    const search = makeInput("text", "Search friends");
    const sort = document.createElement("select");
    Object.assign(sort.style, {
      background: "#15171a",
      color: "#fff",
      border: "1px solid #3a3d44",
      borderRadius: "6px",
      padding: "4px 6px",
      font: "12px sans-serif",
      width: "100%",
      marginTop: "6px",
    });
    for (const [value, label] of [
      ["recent", "Sort: last online"],
      ["ingame", "Sort: in game first"],
      ["name", "Sort: name A–Z"],
    ]) {
      const o = document.createElement("option");
      o.value = value;
      o.textContent = label;
      sort.append(o);
    }

    const status = makeStatus();
    const list = document.createElement("div");
    let friends = [];
    let pinned = new Set(Object.keys(await bxGetLocal("pinnedFriends")));

    const togglePin = async (f) => {
      try {
        await bxTogglePin("pinnedFriends", String(f.id), { name: f.name, displayName: f.displayName, added: Date.now() });
        pinned = new Set(Object.keys(await bxGetLocal("pinnedFriends")));
        render();
      } catch {
        status.textContent = "You can pin up to 30 friends.";
      }
    };

    const render = () => {
      const q = search.value.trim().toLowerCase();
      const shown = friendsSort(friends, sort.value, pinned).filter(
        (f) => !q || f.name.toLowerCase().includes(q) || f.displayName.toLowerCase().includes(q)
      );
      list.textContent = "";
      for (const f of shown) list.append(friendsRow(f, pinned.has(String(f.id)), () => togglePin(f)));
      const online = friends.filter((f) => friendsType(f) > 0).length;
      status.textContent = `${shown.length} of ${friends.length} friends · ${online} online`;
    };

    const load = async () => {
      status.textContent = "Loading friends...";
      try {
        friends = await friendsLoad();
        render();
      } catch (err) {
        status.textContent = "Couldn't load friends. Are you logged in?";
        console.error(BX.tag, err);
      }
    };

    search.addEventListener("input", render);
    sort.addEventListener("change", render);
    panel.body.append(search, sort, makeButton("Refresh", load), status, list);

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
    await load();
  },
});
