// Launcher hub: sidebar navigation + the active tab.
// Each tab lives in pages/tabs/ and registers itself in LAUNCHER_TABS.
// If a tab crashes, only that tab shows an error card; the rest keeps working.
(async function boot() {
  const view = UI.$("view");
  const nav = UI.$("nav");
  const title = UI.$("tabTitle");
  const subtitle = UI.$("tabSubtitle");
  const foot = UI.$("sidebarFoot");
  if (!view || !nav || !title) {
    console.error(UI.tag, "launcher.html is missing required elements; stopping.");
    return;
  }

  const settings = await getSettings();
  UI.applyAccent(settings.accentColor);

  const tabs = LAUNCHER_TABS.slice().sort((a, b) => a.order - b.order);
  const links = new Map();
  let activeId = null;
  let renderToken = 0;

  // ----- Sidebar -----
  for (const tab of tabs) {
    const a = UI.el("a", "nav-item");
    a.href = `#${tab.id}`;
    a.append(UI.el("span", "nav-icon", tab.icon), UI.el("span", "", tab.label));
    nav.append(a);
    links.set(tab.id, a);
  }
  if (foot) {
    const dash = UI.el("a", "btn", "📊 Creator dashboard");
    dash.href = "dashboard.html";
    dash.target = "_blank";
    dash.rel = "noopener";
    foot.append(dash, UI.el("div", "hint", `Version ${chrome.runtime.getManifest().version}`));
  }

  function currentId() {
    const wanted = location.hash.replace("#", "");
    return tabs.some((t) => t.id === wanted) ? wanted : "home";
  }

  // ----- Show a tab -----
  async function show(id) {
    const tab = tabs.find((t) => t.id === id);
    if (!tab) return;
    const token = ++renderToken;
    activeId = id;
    for (const [tid, a] of links) a.classList.toggle("active", tid === id);
    title.textContent = tab.title;
    if (subtitle) subtitle.textContent = tab.subtitle || "";
    document.title = `${tab.title} · Bloxtra`;

    const root = UI.el("div", "stack");
    try {
      await tab.render(root, { refresh: () => show(id) });
    } catch (err) {
      console.error(UI.tag, `tab "${id}" failed`, err);
      bxLogError(`launcher tab: ${id}`, err);
      root.textContent = "";
      const { card, body } = UI.card("This tab hit a problem");
      card.classList.add("error-card");
      body.append(UI.el("p", "muted", `${tab.label} couldn't load: ${err && err.message ? err.message : err}`));
      const retry = UI.el("button", "btn btn--primary", "Try again");
      retry.addEventListener("click", () => show(id));
      body.append(retry);
      root.append(card);
    }
    if (token !== renderToken) return; // another tab was opened while this one loaded
    view.textContent = "";
    view.append(root);
  }

  window.addEventListener("hashchange", () => show(currentId()));

  // Keep the page in step with changes made elsewhere (popup, dock, background).
  let refreshTimer = null;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.accentColor) UI.applyAccent(changes.accentColor.newValue);
    // Only the Home tab shows live status, so it is the only one refreshed automatically.
    if (activeId === "home") {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => show("home"), 400);
    }
  });

  await show(currentId());
})().catch((err) => console.error("[Bloxtra] launcher failed to start", err));
