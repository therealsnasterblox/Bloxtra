// Runs every feature whose page matches. Roblox changes pages without
// reloading, so the path is re-checked on a timer.
let bxLastPath = null;

async function bxRoute() {
  if (location.pathname === bxLastPath) return;
  bxLastPath = location.pathname;

  const routeId = ++BX.routeId;
  document.querySelectorAll("[data-bloxtra-panel]").forEach((el) => el.remove());

  const settings = await getSettings();
  await bxThemeReady;
  BX.accent = bxThemeAccent(settings) || settings.accentColor;
  const ctx = { isStale: () => routeId !== BX.routeId };

  for (const feature of BX_FEATURES) {
    if (!feature.match(location.pathname)) continue;
    try {
      await feature.run(settings, ctx);
    } catch (err) {
      console.error(BX.tag, feature.id, err);
      bxLogError(`feature: ${feature.id}`, err);
    }
  }
}

bxRoute();
setInterval(bxRoute, 700);

// Settings changed (popup or settings page): rebuild panels right away.
chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === "sync") {
    bxLastPath = null;
    bxRoute();
  }
});
