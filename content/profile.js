// ---------- CONFIG ----------
const PROFILE_CONFIG = {
  panelPosition: { bottom: "16px", right: "16px" },
  inventoryDelayMs: 350, // pause between inventory pages (avoids rate limits)
};
const PROFILE_PATH = bxPath("users");
const PROFILE_STATES = ["Offline", "Online", "In game", "In Studio"];

async function profileLoadPresence(userId) {
  // Optional: privacy settings can hide this, so failure is not an error.
  try {
    const { userPresences } = await postJson("https://presence.roblox.com/v1/presence/users", {
      userIds: [Number(userId)],
    });
    return userPresences?.[0] || null;
  } catch (err) {
    console.error(BX.tag, "presence failed", err);
    return null;
  }
}

// Loads a user's limiteds (called "collectibles"), 100 per page.
// Throws Error("private") if the inventory is hidden.
async function profileLoadInventory(userId, maxPages, onProgress) {
  const items = [];
  let cursor = "";
  let stoppedEarly = false;

  for (let page = 0; page < maxPages; page++) {
    const url =
      `https://inventory.roblox.com/v1/users/${userId}/assets/collectibles?limit=100&sortOrder=Asc` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    const res = await fetch(url, { credentials: "include" });
    if (res.status === 403) throw new Error("private");
    if (res.status === 429) {
      stoppedEarly = true; // rate limited: keep what we have
      break;
    }
    if (!res.ok) throw new Error(`${res.status} for inventory`);

    const json = await res.json();
    items.push(...json.data);
    onProgress(items.length);
    cursor = json.nextPageCursor || "";
    if (!cursor) break;
    await sleep(PROFILE_CONFIG.inventoryDelayMs);
  }
  return { items, partial: stoppedEarly || !!cursor };
}

function profileInventoryRows(items, partial) {
  const byAsset = new Map();
  let total = 0;
  for (const it of items) {
    const rap = it.recentAveragePrice || 0;
    total += rap;
    const e = byAsset.get(it.assetId) || { name: it.name, count: 0, rap: 0 };
    e.count++;
    e.rap += rap;
    byAsset.set(it.assetId, e);
  }

  const rows = [
    makeRow("Limiteds", `${fmt(items.length)} (${fmt(byAsset.size)} unique)`),
    makeRow("Total RAP", `${fmt(total)} R$`),
  ];
  const top = [...byAsset.values()].sort((a, b) => b.rap - a.rap).slice(0, 3);
  for (const t of top) {
    rows.push(makeRow(t.count > 1 ? `${t.name} ×${t.count}` : t.name, `${fmt(t.rap)} R$`));
  }
  if (partial) rows.push(makeNote("Partial total: stopped early (page limit or rate limit)."));
  return rows;
}

// ---------- MORE INFO (past usernames, counts, badges, mutual friends) ----------
// Every piece is optional: whatever fails to load is simply left out.
async function profileRenderExtras(box, userId) {
  box.textContent = "";
  box.append(makeNote("Loading..."));
  const safe = (url) => getJson(url).catch(() => null);

  const [names, friendsCount, followers, following, badges, theirFriends, me] = await Promise.all([
    safe(`https://users.roblox.com/v1/users/${userId}/username-history?limit=10&sortOrder=Desc`),
    safe(`https://friends.roblox.com/v1/users/${userId}/friends/count`),
    safe(`https://friends.roblox.com/v1/users/${userId}/followers/count`),
    safe(`https://friends.roblox.com/v1/users/${userId}/followings/count`),
    safe(`https://accountinformation.roblox.com/v1/users/${userId}/roblox-badges`),
    safe(`https://friends.roblox.com/v1/users/${userId}/friends`),
    safe("https://users.roblox.com/v1/users/authenticated"),
  ]);
  box.textContent = "";

  const past = (names?.data || []).map((n) => n.name);
  box.append(makeRow("Past usernames", past.length ? past.join(", ") : "none"));
  if (friendsCount || followers || following) {
    box.append(
      makeRow(
        "Counts",
        `${fmt(friendsCount?.count ?? 0)} friends · ${fmt(followers?.count ?? 0)} followers · ${fmt(following?.count ?? 0)} following`
      )
    );
  }
  if (Array.isArray(badges)) {
    box.append(makeRow("Roblox badges", badges.length ? badges.map((b) => b.name).join(", ") : "none"));
  }

  if (me && String(me.id) !== String(userId) && theirFriends?.data) {
    const mine = await safe(`https://friends.roblox.com/v1/users/${me.id}/friends`);
    if (mine?.data) {
      const mineIds = new Set(mine.data.map((f) => f.id));
      const mutual = theirFriends.data.filter((f) => mineIds.has(f.id));
      const sample = mutual.slice(0, 5).map((f) => f.displayName || f.name).join(", ");
      box.append(makeRow("Mutual friends", `${fmt(mutual.length)}${sample ? `: ${sample}` : ""}`));
    }
  }
}

BX_FEATURES.push({
  id: "profile",
  match: (path) => PROFILE_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showProfilePanel) return;
    const userId = location.pathname.match(PROFILE_PATH)[1];

    const user = await getJson(`https://users.roblox.com/v1/users/${userId}`);
    const presence = settings.showLastOnline ? await profileLoadPresence(userId) : null;
    const panel = await createPanel("bloxtra-profile", "Profile", PROFILE_CONFIG.panelPosition, settings);
    bxRecordRecent("user", userId, user.displayName || user.name, settings);

    const title = document.createElement("b");
    title.textContent = user.displayName || user.name;
    panel.body.append(title);
    panel.body.append(makeRow("Username", `@${user.name}`));
    panel.body.append(makeRow("User ID", userId));

    if (settings.showJoinDate && user.created) {
      panel.body.append(makeRow("Joined", `${fmtDate(user.created)} (${timeAgo(user.created)})`));
    }
    if (presence) {
      panel.body.append(makeRow("Status", PROFILE_STATES[presence.userPresenceType] ?? "Unknown"));
      if (presence.lastOnline) {
        panel.body.append(
          makeRow("Last online", `${timeAgo(presence.lastOnline)} (${new Date(presence.lastOnline).toLocaleString()})`)
        );
      }
    }
    if (user.isBanned) panel.body.append(makeRow("Account", "Banned"));

    const status = makeStatus();
    const inventoryBox = document.createElement("div");

    if (settings.showCopyUserId) {
      panel.body.append(makeButton("Copy user ID", () => copyText(userId, status, "User ID")));
    }
    if (settings.showInventoryValue) {
      panel.body.append(
        makeButton("Inventory value", async () => {
          inventoryBox.textContent = "";
          status.textContent = "Loading inventory...";
          try {
            const { items, partial } = await profileLoadInventory(
              userId,
              settings.inventoryMaxPages,
              (n) => (status.textContent = `Loaded ${fmt(n)} limiteds...`)
            );
            status.textContent = "";
            inventoryBox.append(...profileInventoryRows(items, partial));
          } catch (err) {
            status.textContent =
              err.message === "private"
                ? "This inventory is private."
                : "Couldn't load the inventory (try again in a moment).";
            console.error(BX.tag, err);
          }
        })
      );
    }
    const pinnedFriends = await bxGetLocal("pinnedFriends");
    const pinBtn = makeButton(pinnedFriends[userId] ? "Unpin friend" : "Pin friend", async () => {
      try {
        const now = await bxTogglePin("pinnedFriends", userId, {
          name: user.name,
          displayName: user.displayName || user.name,
          added: Date.now(),
        });
        pinBtn.textContent = now ? "Unpin friend" : "Pin friend";
        status.textContent = now ? "Pinned. It shows in your Pins panel." : "Unpinned.";
      } catch {
        status.textContent = "You can pin up to 30 friends.";
      }
    });
    panel.body.append(pinBtn);

    const extrasBox = document.createElement("div");
    if (settings.showProfileExtras) {
      panel.body.append(
        makeButton("More info", () => {
          if (extrasBox.childElementCount) extrasBox.textContent = ""; // click again to hide
          else profileRenderExtras(extrasBox, userId);
        })
      );
    }
    panel.body.append(status, inventoryBox, extrasBox);

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
  },
});
