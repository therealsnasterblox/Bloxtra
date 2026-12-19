// Quality-of-life tweaks that apply to every Roblox page.
// Roblox changes its page layout often, so the ad selectors below are
// "best effort": add or remove entries if something stops being hidden.
(function () {
  const QOL_CONFIG = {
    adSelectors: [".abp", '[id^="Skyscraper"]', '[id^="Leaderboard"]', ".ads-container", ".ad-slot"],
    sponsoredLabel: "sponsored",                    // text shown on sponsored game tiles
    tileSelector: "li, [class*='game-card'], [class*='grid-item']",
    maxLinksPerTile: 3,                             // safety: never hide big containers
    scanDelayMs: 1000,
  };
  const STYLE_ID = "bloxtra-qol-style";
  const hiddenTiles = [];
  let observer = null;
  let timer = null;
  let settings = null;

  function applyStyle() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    const accent = /^#[0-9a-f]{6}$/i.test(settings.accentColor) ? settings.accentColor : "#335fff";
    let css = "";
    if (settings.applySiteAccent && bxActiveThemeId(settings) === "off") {
      css += `.btn-primary-md, .btn-growth-md, .btn-cta-md { background-color: ${accent} !important; border-color: ${accent} !important; }\n`;
    }
    if (settings.hideAds) {
      css += `${QOL_CONFIG.adSelectors.join(", ")} { display: none !important; }\n`;
    }
    style.textContent = css;
  }

  function scanSponsored() {
    for (const el of document.querySelectorAll("span, p, div")) {
      if (el.childElementCount || el.dataset.bxSeen) continue;
      const text = el.textContent.trim();
      if (!text) continue;
      el.dataset.bxSeen = "1";
      if (text.toLowerCase() !== QOL_CONFIG.sponsoredLabel) continue;

      const tile = el.closest(QOL_CONFIG.tileSelector);
      if (!tile) continue;
      if (tile.querySelectorAll('a[href*="/games/"]').length > QOL_CONFIG.maxLinksPerTile) continue;
      tile.classList.add("bx-hide");
      hiddenTiles.push(tile);
    }
  }

  function restoreTiles() {
    for (const tile of hiddenTiles.splice(0)) tile.classList.remove("bx-hide");
    document.querySelectorAll("[data-bx-seen]").forEach((e) => delete e.dataset.bxSeen);
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(scanSponsored, QOL_CONFIG.scanDelayMs);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (observer) observer.disconnect();
    observer = null;
    clearTimeout(timer);
  }

  async function sync() {
    settings = await getSettings();
    applyStyle();
    if (settings.hideAds) {
      scanSponsored();
      startObserver();
    } else {
      stopObserver();
      restoreTiles();
    }
  }

  sync();
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync") sync();
  });
})();
