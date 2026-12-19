// Theme definitions. To add a theme, copy one entry and change the colors.
// themes.js turns these colors into CSS, so no CSS is needed here.
//
//   dark       true = also recolors text, inputs and menu icons for dark backgrounds
//   radius     corner roundness of boxes and game tiles
//   btnRadius  corner roundness of buttons
//   font       optional font stack for all text (null = keep Roblox's font)
const BX_THEMES = {
  classic2016: {
    name: "Classic 2016",
    dark: false,
    radius: "0px",
    btnRadius: "3px",
    font: '"Source Sans Pro", "Helvetica Neue", Helvetica, Arial, sans-serif',
    flatHeadings: true, // gray, thin section titles like the old site
    vars: {
      navBg: "#0074bd", navText: "#ffffff",
      pageBg: "#e3e3e3", cardBg: "#ffffff", cardBorder: "#e3e3e3",
      text: "#343434", muted: "#6e6e6e",
      accent: "#00a2ff", accentBorder: "#0074bd", accentHover: "#32b5ff", btnText: "#ffffff",
      footerBg: "#ffffff", sidebarBg: "#ffffff",
      shadow: "0 1px 3px rgba(150,150,150,.74)",
    },
  },
  classic2012: {
    name: "Classic 2012 (approx.)",
    dark: false,
    radius: "4px",
    btnRadius: "4px",
    font: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    vars: {
      navBg: "#2b2b2b", navText: "#ffffff",
      pageBg: "#cfcfcf", cardBg: "#f7f7f7", cardBorder: "#b8b8b8",
      text: "#333333", muted: "#666666",
      accent: "#5cb85c", accentBorder: "#4cae4c", accentHover: "#6fc56f", btnText: "#ffffff",
      footerBg: "#e9e9e9", sidebarBg: "#f0f0f0",
      shadow: "0 1px 2px rgba(0,0,0,.35)",
    },
  },
  classic2008: {
    name: "Classic 2008 (approx.)",
    dark: false,
    radius: "3px",
    btnRadius: "3px",
    font: 'Verdana, Geneva, Tahoma, sans-serif',
    vars: {
      navBg: "#1c4f8c", navText: "#ffffff",
      pageBg: "#b9c9de", cardBg: "#eef3f9", cardBorder: "#8aa3c4",
      text: "#1d2b3c", muted: "#4f6580",
      accent: "#e9961a", accentBorder: "#b9760f", accentHover: "#f5ab3a", btnText: "#ffffff",
      footerBg: "#dfe8f3", sidebarBg: "#e6edf6",
      shadow: "0 1px 2px rgba(0,0,0,.3)",
    },
  },
  midnight: {
    name: "Midnight",
    dark: true,
    radius: "8px",
    btnRadius: "8px",
    font: null,
    vars: {
      navBg: "#0a0f1f", navText: "#e8ecff",
      pageBg: "#0b1020", cardBg: "#141b34", cardBorder: "#232c4d",
      text: "#e8ecff", muted: "#9aa6d6",
      accent: "#5b7cff", accentBorder: "#4561e0", accentHover: "#7a95ff", btnText: "#ffffff",
      footerBg: "#0a0f1f", sidebarBg: "#0f1630",
      shadow: "0 1px 4px rgba(0,0,0,.6)",
    },
  },
  slate: {
    name: "Slate",
    dark: true,
    radius: "6px",
    btnRadius: "6px",
    font: null,
    vars: {
      navBg: "#1f2429", navText: "#f0f2f4",
      pageBg: "#2a3036", cardBg: "#343b42", cardBorder: "#424a52",
      text: "#eef1f3", muted: "#aab2ba",
      accent: "#3fb6a8", accentBorder: "#2f9a8d", accentHover: "#5fd0c2", btnText: "#ffffff",
      footerBg: "#1f2429", sidebarBg: "#2f353b",
      shadow: "0 1px 4px rgba(0,0,0,.5)",
    },
  },
  ocean: {
    name: "Ocean",
    dark: false,
    radius: "6px",
    btnRadius: "6px",
    font: null,
    vars: {
      navBg: "#075985", navText: "#ffffff",
      pageBg: "#e7f3fb", cardBg: "#ffffff", cardBorder: "#cfe5f3",
      text: "#0f2a3a", muted: "#4a6a80",
      accent: "#0ea5e9", accentBorder: "#0284c7", accentHover: "#38bdf8", btnText: "#ffffff",
      footerBg: "#ffffff", sidebarBg: "#f5fafe",
      shadow: "0 1px 3px rgba(7,89,133,.25)",
    },
  },
  forest: {
    name: "Forest",
    dark: false,
    radius: "6px",
    btnRadius: "6px",
    font: null,
    vars: {
      navBg: "#1b5e3a", navText: "#ffffff",
      pageBg: "#e6efe6", cardBg: "#ffffff", cardBorder: "#cfe0cf",
      text: "#1c2b21", muted: "#4f6b57",
      accent: "#2e9e5b", accentBorder: "#237a46", accentHover: "#4cb877", btnText: "#ffffff",
      footerBg: "#ffffff", sidebarBg: "#f4f9f4",
      shadow: "0 1px 3px rgba(27,94,58,.25)",
    },
  },
  sunset: {
    name: "Sunset",
    dark: false,
    radius: "6px",
    btnRadius: "6px",
    font: null,
    vars: {
      navBg: "#c2410c", navText: "#ffffff",
      pageBg: "#fff1e6", cardBg: "#ffffff", cardBorder: "#f6d8c0",
      text: "#3a1d0d", muted: "#8a5a3c",
      accent: "#f97316", accentBorder: "#d9600c", accentHover: "#fb923c", btnText: "#ffffff",
      footerBg: "#ffffff", sidebarBg: "#fff8f2",
      shadow: "0 1px 3px rgba(194,65,12,.25)",
    },
  },
  rose: {
    name: "Rose",
    dark: false,
    radius: "10px",
    btnRadius: "10px",
    font: null,
    vars: {
      navBg: "#be185d", navText: "#ffffff",
      pageBg: "#fdecf2", cardBg: "#ffffff", cardBorder: "#f6cadb",
      text: "#3a0f22", muted: "#8c4a66",
      accent: "#ec4899", accentBorder: "#cf3a86", accentHover: "#f472b6", btnText: "#ffffff",
      footerBg: "#ffffff", sidebarBg: "#fff5f9",
      shadow: "0 1px 3px rgba(190,24,93,.25)",
    },
  },
  terminal: {
    name: "Terminal",
    dark: true,
    radius: "0px",
    btnRadius: "0px",
    font: 'Consolas, "Courier New", monospace',
    vars: {
      navBg: "#001a00", navText: "#33ff66",
      pageBg: "#000000", cardBg: "#021202", cardBorder: "#0b5d1e",
      text: "#33ff66", muted: "#1fa84a",
      accent: "#00cc44", accentBorder: "#00ff55", accentHover: "#00e64d", btnText: "#001a00",
      footerBg: "#001a00", sidebarBg: "#010d01",
      shadow: "0 0 6px rgba(0,255,85,.25)",
    },
  },
  synthwave: {
    name: "Synthwave",
    dark: true,
    radius: "8px",
    btnRadius: "8px",
    font: null,
    vars: {
      navBg: "#2d0b5a", navText: "#ffe6ff",
      pageBg: "#1a0b2e", cardBg: "#26104a", cardBorder: "#4a1f8a",
      text: "#ffe6ff", muted: "#c79bff",
      accent: "#ff2fb3", accentBorder: "#d11f94", accentHover: "#ff5fc6", btnText: "#ffffff",
      footerBg: "#2d0b5a", sidebarBg: "#20093d",
      shadow: "0 0 8px rgba(255,47,179,.25)",
    },
  },
};

const BX_THEME_ORDER = Object.keys(BX_THEMES);

// ---------- "MY THEME" (built on the settings page) ----------
// Only plain hex colors are accepted, so nothing but colors can end up in the CSS.
const BX_CUSTOM_FIELDS = [
  ["navBg", "Top bar"], ["navText", "Top bar text"],
  ["pageBg", "Page background"], ["cardBg", "Boxes"], ["cardBorder", "Box border"],
  ["text", "Text"], ["muted", "Section titles"],
  ["accent", "Buttons"], ["accentBorder", "Button border"], ["accentHover", "Button hover"], ["btnText", "Button text"],
  ["footerBg", "Footer"], ["sidebarBg", "Left menu"],
];
const BX_CUSTOM_RADII = ["0px", "6px", "10px"];

// Cleans anything (including pasted backups) into { dark, radius, vars }.
function bxSanitizeCustomTheme(raw) {
  const base = BX_THEMES.classic2016.vars;
  const vars = {};
  for (const [key] of BX_CUSTOM_FIELDS) {
    const v = raw && raw.vars ? raw.vars[key] : null;
    vars[key] = /^#[0-9a-fA-F]{6}$/.test(v) ? v : base[key];
  }
  return {
    dark: !!(raw && raw.dark),
    radius: BX_CUSTOM_RADII.includes(raw && raw.radius) ? raw.radius : "6px",
    vars,
  };
}

// Turns the saved custom theme into a full theme object like the ones above.
function bxBuildCustomTheme(raw) {
  const c = bxSanitizeCustomTheme(raw);
  return {
    name: "My theme",
    dark: c.dark,
    radius: c.radius,
    btnRadius: c.radius === "0px" ? "3px" : c.radius,
    font: null,
    vars: { ...c.vars, shadow: c.dark ? "0 1px 4px rgba(0,0,0,.5)" : "0 1px 3px rgba(0,0,0,.25)" },
  };
}
