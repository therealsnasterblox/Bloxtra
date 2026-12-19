// Home tab: status at a glance and one-click shortcuts.
(function () {
  // "in 3 min" for a background alarm, or "" when it isn't scheduled.
  function nextIn(alarms, name) {
    const a = alarms.find((x) => x.name === name);
    if (!a) return "";
    const min = Math.round((a.scheduledTime - Date.now()) / 60000);
    return min <= 0 ? "any moment now" : `in ${min} min`;
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function statCard(label, value, sub, href) {
    const card = UI.el(href ? "a" : "div", "stat");
    if (href) card.href = href;
    card.append(UI.el("div", "stat-label", label), UI.el("div", "stat-value", value));
    if (sub) card.append(UI.el("div", "stat-sub", sub));
    return card;
  }

  function themeName(settings) {
    if (settings.theme === "off") return "Default";
    if (settings.theme === "custom") return "My theme";
    return (BX_THEMES[settings.theme] || {}).name || "Default";
  }

  // Pings a public Roblox endpoint so you can see whether Roblox is reachable.
  async function checkRoblox(valueEl, subEl) {
    valueEl.textContent = "Checking...";
    subEl.textContent = "";
    const start = performance.now();
    try {
      await fetch("https://games.roblox.com/v1/games?universeIds=1", { cache: "no-store" });
      valueEl.textContent = "Online";
      subEl.textContent = `${Math.round(performance.now() - start)} ms`;
    } catch {
      valueEl.textContent = "Unreachable";
      subEl.textContent = "Check your internet connection.";
    }
  }

  LAUNCHER_TABS.push({
    id: "home",
    label: "Home",
    icon: "⌂",
    order: 1,
    title: "Control center",
    subtitle: "Status at a glance and one-click shortcuts.",

    async render(root) {
      const settings = await getSettings();
      const data = await UI.guard(
        "read storage",
        () => chrome.storage.local.get(["watchlist", "trackedGames", "pinnedGames", "pinnedFriends", "recent", "errorLog"]),
        {}
      );
      const alarms = await UI.guard("read alarms", () => chrome.alarms.getAll(), []);

      const toggles = SETTINGS_SCHEMA.flatMap((g) => g.items).filter((i) => i.type === "toggle");
      const on = toggles.filter((i) => settings[i.key]).length;
      const watchCount = Object.keys(data.watchlist || {}).length;
      const trackedCount = Object.keys(data.trackedGames || {}).length;
      const pinG = Object.keys(data.pinnedGames || {}).length;
      const pinF = Object.keys(data.pinnedFriends || {}).length;

      // ----- Status -----
      root.append(UI.el("div", "section-title", "Status"));
      const grid = UI.el("div", "stat-grid");

      const features = statCard("Features", `${on} / ${toggles.length}`, "switched on", "#features");
      const meter = UI.el("div", "meter");
      const bar = UI.el("span");
      bar.style.width = `${Math.round((on / Math.max(1, toggles.length)) * 100)}%`;
      meter.append(bar);
      features.append(meter);

      const themeSub = settings.themeSchedule ? `Night theme from ${settings.nightStart}:00 to ${settings.nightEnd}:00` : "Recolors Roblox pages";
      const watchSub = [watchCount === 1 ? "item watched" : "items watched", nextIn(alarms, "bx-watchlist") && `next check ${nextIn(alarms, "bx-watchlist")}`].filter(Boolean).join(" · ");
      const trackSub = [trackedCount === 1 ? "game tracked" : "games tracked", nextIn(alarms, "bx-history") && `next snapshot ${nextIn(alarms, "bx-history")}`].filter(Boolean).join(" · ");

      const alerts = UI.el("div", "stat");
      alerts.append(UI.el("div", "stat-label", "Alerts"));
      const pills = UI.el("div", "cluster mt-sm");
      for (const [label, enabled] of [
        ["Price", settings.watchNotifications],
        ["Deals", settings.dealFinder],
        ["Friends", settings.friendAlerts || settings.friendAlertGames],
        ["Spikes", settings.spikeAlerts],
      ]) {
        pills.append(UI.pill(`${enabled ? "●" : "○"} ${label}`, enabled ? "ok" : "off"));
      }
      alerts.append(pills);

      const roblox = statCard("Roblox", "…", "");
      const [rValue, rSub] = [roblox.children[1], UI.el("div", "stat-sub")];
      roblox.append(rSub);
      const recheck = UI.el("button", "btn btn--sm mt-sm", "Recheck");
      recheck.addEventListener("click", () => checkRoblox(rValue, rSub));
      roblox.append(recheck);

      grid.append(
        features,
        statCard("Theme", themeName(settings), themeSub, "#themes"),
        statCard("Watchlist", String(watchCount), watchSub, "#library"),
        statCard("Tracked games", String(trackedCount), trackSub, "#library"),
        statCard("Pins", String(pinG + pinF), `${plural(pinG, "game", "games")} · ${plural(pinF, "friend", "friends")}`, "#library"),
        alerts,
        statCard("Dock", settings.showDock ? "On" : "Off", settings.showDock ? `Bottom ${settings.dockSide} of Roblox pages` : "Floating button hidden", "#features"),
        roblox
      );
      root.append(grid);
      checkRoblox(rValue, rSub);

      // ----- Quick actions -----
      root.append(UI.el("div", "section-title", "Quick actions"));
      const actions = UI.el("div", "actions");
      for (const [icon, label, href, external] of [
        ["🏠", "Roblox home", "https://www.roblox.com/home", true],
        ["🛒", "Marketplace", "https://www.roblox.com/catalog", true],
        ["🔁", "Trades", "https://www.roblox.com/trades", true],
        ["👥", "Friends", "https://www.roblox.com/users/friends", true],
        ["📊", "Creator dashboard", "dashboard.html", true],
        ["🎛", "Features", "#features", false],
        ["🎨", "Themes", "#themes", false],
        ["📌", "Library", "#library", false],
      ]) {
        const a = UI.el("a", "action");
        a.href = href;
        if (external) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        a.append(UI.el("span", "action-icon", icon), UI.el("span", "", label));
        actions.append(a);
      }
      root.append(actions);

      // ----- Recently viewed -----
      const recent = (data.recent || []).filter((r) => UI.recentUrl(r.type, r.id)).slice(0, 8);
      const rec = UI.card("Recently viewed", "Pages you opened on Roblox");
      if (!recent.length) rec.body.append(UI.empty(settings.trackRecent ? "Nothing yet. Pages you open on Roblox show up here." : "Recently viewed is switched off in Features."));
      for (const r of recent) {
        const row = UI.el("div", "list-row");
        const main = UI.el("div", "list-row-main");
        const link = UI.el("a", "list-row-title", r.name);
        link.href = UI.recentUrl(r.type, r.id);
        link.target = "_blank";
        link.rel = "noopener";
        main.append(link, UI.el("div", "hint", `${UI.RECENT_LABELS[r.type]} · ${timeAgo(r.t)}`));
        row.append(main);
        rec.body.append(row);
      }
      root.append(UI.el("div", "section-title", "Activity"), rec.card);

      // ----- Problems (only when there are any) -----
      const errors = (data.errorLog || []).slice(-5).reverse();
      if (errors.length) {
        const err = UI.card("Recent problems", "Bloxtra caught these and kept running. Details are under Tools > Diagnostics.");
        err.card.classList.add("error-card");
        for (const e of errors) {
          const row = UI.el("div", "log-row");
          row.append(UI.el("span", "log-time", new Date(e.t).toLocaleTimeString()), UI.el("span", "", `${e.source}: ${e.message}`));
          err.body.append(row);
        }
        root.append(err.card);
      }
    },
  });
})();
