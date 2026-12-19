// Turns a theme from theme-data.js into CSS and applies it to Roblox pages.
//
// Roblox changes its page markup from time to time. If part of a page isn't
// themed, add that element's selector to the matching list below (or use the
// "Custom CSS" box on the settings page).
const THEME_SELECTORS = {
  page: ["body", "#rbx-body", ".rbx-body", "#wrap", ".content", "#content", ".container-main"],
  navbar: ["#header", ".rbx-header", ".navbar-fixed-top"],
  navText: ["#header :not(input):not(textarea)", ".rbx-header :not(input):not(textarea)"],
  navIcons: [
    '#header [class^="icon-"]',
    '#header [class*=" icon-"]',
    '.rbx-header [class^="icon-"]',
    '.rbx-header [class*=" icon-"]',
  ],
  sidebar: ["#left-navigation-container", ".rbx-left-col", "#navigation", ".left-col-list"],
  sidebarIcons: ['[class*="icon-nav-"]'],
  card: [
    ".section-content", ".content-background", ".game-card-container",
    ".rbx-tab-content", ".modal-content", ".dropdown-menu", ".popover-content",
  ],
  footer: [".container-footer", "#footer-container", ".footer", "footer"],
  chat: ["#chat-container .chat-header", ".chat-header", "#chat-header"],
  primaryButtons: [
    ".btn-primary-md", ".btn-primary-lg", ".btn-primary-sm",
    ".btn-cta-md", ".btn-cta-lg", ".btn-growth-md", ".btn-growth-lg",
  ],
  secondaryButtons: [".btn-secondary-md", ".btn-secondary-lg", ".btn-control-md", ".btn-control-sm"],
  inputs: ["input", "textarea", "select"],
  headings: [".container-header h1", ".container-header h2", ".container-header h3"],
};

const THEME_TEXT_TAGS = "p,span,div,li,label,td,th,small,b,strong,h1,h2,h3,h4,h5,h6";
const THEME_STYLE_ID = "bloxtra-theme-style";
const THEME_CUSTOM_ID = "bloxtra-custom-css";

let bxCustomRaw = null; // the saved "My theme" (loaded from storage)

// A theme object for an id: a built-in theme, "custom", or undefined ("off").
function bxGetTheme(id) {
  return id === "custom" ? bxBuildCustomTheme(bxCustomRaw) : BX_THEMES[id];
}

// True when the current hour is inside the night window (it may wrap past midnight).
function bxIsNight(settings, now = new Date()) {
  const h = now.getHours();
  const a = settings.nightStart;
  const b = settings.nightEnd;
  if (a === b) return false;
  return a < b ? h >= a && h < b : h >= a || h < b;
}

// Which theme should be showing right now (the night theme when scheduled).
function bxActiveThemeId(settings, now = new Date()) {
  return settings.themeSchedule && bxIsNight(settings, now) ? settings.nightTheme : settings.theme;
}

// The accent color of the active theme (used for Bloxtra's own buttons), or null.
function bxThemeAccent(settings) {
  const t = bxGetTheme(bxActiveThemeId(settings));
  return t ? t.vars.accent : null;
}

// Builds the stylesheet text for one theme id ("" if the id is unknown).
function bxThemeCss(id) {
  const t = bxGetTheme(id);
  if (!t) return "";
  const v = t.vars;
  const S = THEME_SELECTORS;
  const both = (sels, prefix = "") => sels.flatMap((s) => [`${prefix}${s}`, `${prefix}${s} *`]);
  // Every declaration gets !important so it beats Roblox's own styles.
  const rule = (sels, body) =>
    `${sels.join(", ")} { ${body
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => `${d} !important`)
      .join("; ")}; }\n`;

  let css = "";
  css += rule(S.page, `background-color:${v.pageBg}; color:${v.text}`);
  if (t.font) {
    css += rule(
      [`body :where(a,button,input,textarea,select,${THEME_TEXT_TAGS}):not([class*="icon"])`],
      `font-family:${t.font}`
    );
  }
  if (t.dark) {
    css += rule([`body :where(${THEME_TEXT_TAGS}):not([class*="icon"])`], `color:${v.text}`);
    css += rule(S.inputs, `background-color:${v.cardBg}; color:${v.text}; border-color:${v.cardBorder}`);
    css += rule(S.sidebarIcons, "filter:invert(1)");
    css += rule(both(S.secondaryButtons, "body "), `background-color:${v.cardBorder}; border-color:${v.cardBorder}; color:${v.text}`);
  }
  css += rule(S.navbar, `background-color:${v.navBg}; border-color:${v.navBg}; box-shadow:none`);
  css += rule(S.navText, `color:${v.navText}`);
  css += rule(S.navIcons, "filter:brightness(0) invert(1)");
  css += rule(S.sidebar, `background-color:${v.sidebarBg}`);
  css += rule(
    S.card,
    `background-color:${v.cardBg}; border:1px solid ${v.cardBorder}; border-radius:${t.radius}; box-shadow:${v.shadow}`
  );
  css += rule(S.footer, `background-color:${v.footerBg}`);
  css += rule(S.chat, `background-color:${v.navBg}; color:${v.navText}`);
  css += rule(
    S.primaryButtons,
    `background-color:${v.accent}; border-color:${v.accentBorder}; border-radius:${t.btnRadius}`
  );
  css += rule(S.primaryButtons.map((s) => `${s}:hover`), `background-color:${v.accentHover}`);
  css += rule(both(S.primaryButtons, "body "), `color:${v.btnText}`);
  if (t.flatHeadings) css += rule(S.headings, `color:${v.muted}; font-weight:400`);
  return css;
}

// ---------- APPLYING (runs at document_start so the page doesn't flash) ----------
function bxStyleEl(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("style");
    el.id = id;
    (document.head || document.documentElement).appendChild(el);
  }
  return el;
}

// Our styles must come after Roblox's, so move them to the end once the page has loaded.
function bxBringToFront() {
  for (const id of [THEME_STYLE_ID, THEME_CUSTOM_ID]) {
    const el = document.getElementById(id);
    if (el) (document.head || document.documentElement).appendChild(el);
  }
}

async function bxSyncTheme() {
  const s = await getSettings();
  const { customCss = "", customTheme = null } = await chrome.storage.local.get(["customCss", "customTheme"]);
  bxCustomRaw = customTheme;
  const id = bxActiveThemeId(s);
  bxStyleEl(THEME_STYLE_ID).textContent = id === "off" ? "" : bxThemeCss(id);
  bxStyleEl(THEME_CUSTOM_ID).textContent = s.customCssEnabled ? customCss : "";
}

// main.js waits for this so Bloxtra's own buttons start with the right accent color.
const bxThemeReady = bxSyncTheme().catch((err) => {
  console.error("[Bloxtra] theme failed to load", err);
  bxLogError("theme", err);
});
document.addEventListener("DOMContentLoaded", bxBringToFront);
window.addEventListener("load", bxBringToFront);
setInterval(bxSyncTheme, 60000); // picks up the night schedule changing
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" || (area === "local" && (changes.customCss || changes.customTheme))) bxSyncTheme();
});
