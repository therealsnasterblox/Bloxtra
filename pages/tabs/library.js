// Library tab: your watchlist, tracked games and pins in one place.
(function () {
  const isId = (id) => /^\d+$/.test(id);

  function link(text, href) {
    const a = UI.el("a", "list-row-title", text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // ===== Watchlist =====
  async function watchlistCard(api) {
    const { card, tools, body } = UI.card("Watchlist", "Items Bloxtra checks for price alerts. Add items with “Watch item” on an item page.");
    const list = await UI.guard("read watchlist", getWatchlist, {});
    const ids = Object.keys(list).filter(isId);

    const check = UI.el("button", "btn btn--sm", "Check prices now");
    check.addEventListener("click", async () => {
      check.disabled = true;
      check.textContent = "Checking...";
      await UI.guard("check watchlist", () => chrome.runtime.sendMessage({ type: "checkWatchlistNow" }));
      UI.toast("Checked");
      api.refresh();
    });
    tools.append(check);

    if (!ids.length) body.append(UI.empty("Nothing watched yet."));
    for (const id of ids) {
      const e = list[id];
      const row = UI.el("div", "list-row");
      const main = UI.el("div", "list-row-main");
      const last = e.lastPrice != null ? `${fmt(e.lastPrice)} R$` : "unknown";
      const when = e.lastChecked ? ` · checked ${timeAgo(e.lastChecked)}` : "";
      main.append(link(e.name, `https://www.roblox.com/catalog/${id}`), UI.el("div", "hint", `Last price: ${last}${when}`));

      const target = UI.el("input", "input");
      target.type = "number";
      target.min = "1";
      target.value = e.target;
      target.title = "Alert at or below (R$)";
      target.addEventListener("change", async () => {
        const v = Math.floor(Number(target.value));
        if (!(v > 0)) {
          target.value = e.target;
          return;
        }
        const current = await getWatchlist();
        if (!current[id]) return;
        current[id].target = v;
        current[id].alerted = false;
        await saveWatchlist(current);
        UI.toast("Saved");
      });

      const remove = UI.el("button", "btn btn--sm btn--danger", "Remove");
      remove.addEventListener("click", async () => {
        const current = await getWatchlist();
        delete current[id];
        await saveWatchlist(current);
        api.refresh();
      });

      const tools2 = UI.el("div", "list-row-tools");
      tools2.append(UI.el("span", "hint", "alert ≤"), target, remove);
      row.append(main, tools2);
      body.append(row);
    }
    return card;
  }

  // ===== Tracked games =====
  async function trackedCard(api) {
    const { card, body } = UI.card("Tracked games", "Games with a history graph and spike alerts. Track from a game page or the Creator dashboard.");
    const data = await UI.guard("read tracked", () => chrome.storage.local.get(["trackedGames", "gameHistory"]), {});
    const tracked = data.trackedGames || {};
    const history = data.gameHistory || {};
    const ids = Object.keys(tracked).filter(isId);

    if (!ids.length) body.append(UI.empty("No games tracked yet."));
    for (const id of ids) {
      const row = UI.el("div", "list-row");
      const main = UI.el("div", "list-row-main");
      const count = history[id]?.points?.length || 0;
      main.append(UI.el("div", "list-row-title", tracked[id].name || `Game ${id}`), UI.el("div", "hint", `${fmt(count)} snapshots saved`));

      const clear = UI.el("button", "btn btn--sm", "Clear data");
      clear.addEventListener("click", async () => {
        const { gameHistory: hist = {} } = await chrome.storage.local.get("gameHistory");
        delete hist[id];
        await chrome.storage.local.set({ gameHistory: hist });
        api.refresh();
      });
      const stop = UI.el("button", "btn btn--sm btn--danger", "Stop tracking");
      stop.addEventListener("click", async () => {
        const { trackedGames: t = {} } = await chrome.storage.local.get("trackedGames");
        delete t[id];
        await chrome.storage.local.set({ trackedGames: t });
        api.refresh();
      });
      const tools = UI.el("div", "list-row-tools");
      tools.append(clear, stop);
      row.append(main, tools);
      body.append(row);
    }
    return card;
  }

  // ===== Pins =====
  async function pinsCard(api) {
    const { card, body } = UI.card("Pins", "Pinned games and friends show in the Pins panel on Roblox and in the toolbar popup.");
    const games = await UI.guard("read pinned games", () => bxGetLocal("pinnedGames"), {});
    const friends = await UI.guard("read pinned friends", () => bxGetLocal("pinnedFriends"), {});
    const gameIds = Object.keys(games).filter(isId);
    const friendIds = Object.keys(friends).filter(isId);

    if (!gameIds.length && !friendIds.length) body.append(UI.empty("Nothing pinned yet."));

    const addRow = (key, id, kind, label, href) => {
      const row = UI.el("div", "list-row");
      const main = UI.el("div", "list-row-main");
      main.append(link(label, href), UI.el("div", "hint", kind));
      const unpin = UI.el("button", "btn btn--sm btn--danger", "Unpin");
      unpin.addEventListener("click", async () => {
        await bxTogglePin(key, id, null);
        api.refresh();
      });
      row.append(main, unpin);
      body.append(row);
    };
    for (const id of gameIds) addRow("pinnedGames", id, "Game", games[id].name, `https://www.roblox.com/games/${id}`);
    for (const id of friendIds) {
      const f = friends[id];
      addRow("pinnedFriends", id, "Friend", f.displayName || f.name, `https://www.roblox.com/users/${id}/profile`);
    }
    return card;
  }

  LAUNCHER_TABS.push({
    id: "library",
    label: "Library",
    icon: "📌",
    order: 4,
    title: "Library",
    subtitle: "Your watchlist, tracked games and pins.",

    async render(root, api) {
      root.append(await watchlistCard(api), await trackedCard(api), await pinsCard(api));
    },
  });
})();
