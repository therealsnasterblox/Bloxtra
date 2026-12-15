// ---------- SHARED HELPERS (used by every feature file) ----------
const BX = {
  tag: "[Bloxtra]",
  accent: "#335fff",
  routeId: 0,
};
const BX_FEATURES = []; // each feature file registers itself here

// Matches /games/123, /de/games/123, /catalog/123 ... Pass one name or a list.
const bxPath = (names) =>
  new RegExp(`^/(?:[a-z]{2}(?:-[a-z]{2,4})?/)?(?:${[].concat(names).join("|")})/(\\d+)`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- NETWORK ----------
async function getJson(url) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

let bxCsrf = null;
async function postJson(url, body) {
  const send = () =>
    fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(bxCsrf ? { "X-CSRF-TOKEN": bxCsrf } : {}),
      },
      body: JSON.stringify(body),
    });
  let res = await send();
  if (res.status === 403 && res.headers.get("x-csrf-token")) {
    bxCsrf = res.headers.get("x-csrf-token"); // Roblox hands out the token on the first 403
    res = await send();
  }
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

function openSettings() {
  chrome.runtime.sendMessage({ type: "openSettings" });
}

// ---------- FORMATTING ----------
const fmt = (n) => Number(n).toLocaleString();
const fmtDate = (d) => new Date(d).toLocaleDateString();

function timeAgo(date) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [name, secs] of units) {
    const v = Math.floor(s / secs);
    if (v >= 1) return `${v} ${name}${v > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

// ---------- PINS ----------
async function bxGetLocal(key) {
  const o = await chrome.storage.local.get(key);
  return o[key] || {};
}

// Adds the entry if it is missing, removes it if it is there.
// Returns true when it is now stored. Throws Error("pin limit") past the maximum.
async function bxTogglePin(key, id, entry, max = 30) {
  const map = await bxGetLocal(key);
  if (map[id]) {
    delete map[id];
    await chrome.storage.local.set({ [key]: map });
    return false;
  }
  if (Object.keys(map).length >= max) throw new Error("pin limit");
  map[id] = entry;
  await chrome.storage.local.set({ [key]: map });
  return true;
}

// ---------- RECENTLY VIEWED ----------
async function bxRecordRecent(type, id, name, settings) {
  if (!settings.trackRecent) return;
  const { recent = [] } = await chrome.storage.local.get("recent");
  const list = recent.filter((r) => !(r.type === type && r.id === String(id)));
  list.unshift({ type, id: String(id), name: String(name), t: Date.now() });
  await chrome.storage.local.set({ recent: list.slice(0, 30) });
}

// ---------- UI HELPERS ----------
function makeRow(label, value) {
  const row = document.createElement("div");
  const l = document.createElement("span");
  l.textContent = `${label}: `;
  l.style.opacity = ".65";
  const v = document.createElement("span");
  v.textContent = value; // textContent = safe against HTML in names
  row.append(l, v);
  return row;
}

function makeNote(text) {
  const n = document.createElement("div");
  n.style.cssText = "font-size:11px;opacity:.65;margin-top:4px";
  n.textContent = text;
  return n;
}

function makeButton(label, onClick) {
  const b = document.createElement("button");
  b.textContent = label;
  Object.assign(b.style, {
    background: BX.accent,
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    padding: "5px 8px",
    margin: "6px 6px 0 0",
    cursor: "pointer",
    font: "12px sans-serif",
  });
  b.addEventListener("click", onClick);
  return b;
}

function makeInput(type, placeholder) {
  const i = document.createElement("input");
  i.type = type;
  i.placeholder = placeholder;
  Object.assign(i.style, {
    background: "#15171a",
    color: "#fff",
    border: "1px solid #3a3d44",
    borderRadius: "6px",
    padding: "4px 6px",
    font: "12px sans-serif",
    width: "100%",
    boxSizing: "border-box",
    marginTop: "6px",
  });
  return i;
}

function makeStatus() {
  const s = document.createElement("div");
  Object.assign(s.style, { fontSize: "12px", opacity: ".8", marginTop: "6px", minHeight: "16px" });
  return s;
}

async function copyText(text, status, what) {
  try {
    await navigator.clipboard.writeText(String(text));
    status.textContent = `${what} copied.`;
  } catch (err) {
    status.textContent = "Copy failed.";
    console.error(BX.tag, err);
  }
}

// Line chart from points [{ t: timestamp, v: value }] sorted by time (needs 2+).
function makeLineChart(points, caption) {
  const W = 250;
  const H = 54;
  const ns = "http://www.w3.org/2000/svg";
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const t0 = points[0].t;
  const tSpan = points[points.length - 1].t - t0 || 1;

  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("width", "100%");
  svg.style.marginTop = "6px";

  const line = document.createElementNS(ns, "polyline");
  line.setAttribute(
    "points",
    points
      .map((p) => `${((p.t - t0) / tSpan) * W},${H - 4 - ((p.v - min) / span) * (H - 8)}`)
      .join(" ")
  );
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", BX.accent);
  line.setAttribute("stroke-width", "2");
  svg.append(line);

  const wrap = document.createElement("div");
  wrap.append(svg, makeNote(caption));
  return wrap;
}

function headerButton(text, title, onClick) {
  const b = document.createElement("button");
  b.textContent = text;
  b.title = title;
  Object.assign(b.style, {
    background: "transparent",
    color: "#fff",
    border: "none",
    cursor: "pointer",
    font: "14px sans-serif",
    padding: "0 4px",
  });
  b.addEventListener("click", onClick);
  return b;
}

// A draggable, collapsible panel. Position and collapsed state are remembered.
async function createPanel(id, titleText, defaultPos, settings, width = 280) {
  const posKey = `pos:${id}`;
  const colKey = `collapsed:${id}`;
  const saved = await chrome.storage.local.get([posKey, colKey]);
  const pos = saved[posKey];
  let collapsed = saved[colKey] ?? settings.startCollapsed;

  const el = document.createElement("div");
  el.id = id;
  el.dataset.bloxtraPanel = "1";
  Object.assign(el.style, {
    position: "fixed",
    zIndex: 99999,
    background: `rgba(31,33,37,${settings.panelOpacity})`,
    color: "#fff",
    borderRadius: "8px",
    font: "13px/1.5 sans-serif",
    boxShadow: "0 2px 10px rgba(0,0,0,.5)",
    width: `${width}px`,
    maxWidth: "90vw",
  });
  if (pos) {
    el.style.left = Math.min(Math.max(0, pos.left), window.innerWidth - 60) + "px";
    el.style.top = Math.min(Math.max(0, pos.top), window.innerHeight - 30) + "px";
  } else {
    Object.assign(el.style, defaultPos);
  }

  // Header = drag handle + buttons
  const header = document.createElement("div");
  Object.assign(header.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "6px 8px 6px 12px",
    cursor: "move",
    touchAction: "none",
    userSelect: "none",
    borderBottom: "1px solid #3a3d44",
  });
  const brand = document.createElement("span");
  brand.textContent = `BLOXTRA · ${titleText}`;
  Object.assign(brand.style, { fontSize: "11px", opacity: ".7", letterSpacing: ".5px" });

  const body = document.createElement("div");
  Object.assign(body.style, { padding: "8px 14px 12px", maxHeight: "60vh", overflowY: "auto" });
  body.style.display = collapsed ? "none" : "block";

  const toggle = headerButton(collapsed ? "+" : "–", "Collapse / expand", () => {
    collapsed = !collapsed;
    body.style.display = collapsed ? "none" : "block";
    toggle.textContent = collapsed ? "+" : "–";
    chrome.storage.local.set({ [colKey]: collapsed });
  });
  const gear = headerButton("⚙", "Bloxtra Settings", openSettings);
  const buttons = document.createElement("span");
  buttons.append(gear, toggle);
  header.append(brand, buttons);

  // Dragging
  header.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = el.getBoundingClientRect();
    Object.assign(el.style, { left: r.left + "px", top: r.top + "px", right: "auto", bottom: "auto" });
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    header.setPointerCapture(e.pointerId);
    const move = (ev) => {
      el.style.left = Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - 60) + "px";
      el.style.top = Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - 30) + "px";
    };
    const up = () => {
      header.removeEventListener("pointermove", move);
      header.removeEventListener("pointerup", up);
      chrome.storage.local.set({
        [posKey]: { left: parseInt(el.style.left, 10), top: parseInt(el.style.top, 10) },
      });
    };
    header.addEventListener("pointermove", move);
    header.addEventListener("pointerup", up);
  });

  el.append(header, body);
  return { el, body };
}
