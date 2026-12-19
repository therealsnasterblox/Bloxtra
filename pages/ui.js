// Small UI helpers shared by the launcher, popup and dashboard pages.
// Every helper is defensive: a missing element or a storage error is logged and
// reported, but never stops the rest of the page from working.
const LAUNCHER_TABS = []; // each file in pages/tabs/ adds itself here

const UI = {
  tag: "[Bloxtra]",

  // Create an element: UI.el("div", "card", "some text")
  el(tag, cls = "", text = "") {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  },

  // Find an element by id; warns (instead of crashing) when it is missing.
  $(id) {
    const n = document.getElementById(id);
    if (!n) console.warn(UI.tag, `missing element #${id}`);
    return n;
  },

  // Run something that may fail. Problems are logged and the fallback is returned.
  async guard(label, fn, fallback = null) {
    try {
      return await fn();
    } catch (err) {
      console.error(UI.tag, label, err);
      bxLogError(label, err);
      return fallback;
    }
  },

  toast(text, kind = "ok") {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = text;
    t.className = kind === "error" ? "toast toast--error show" : "toast show";
    clearTimeout(UI._toastTimer);
    UI._toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  },

  // Saves one or several settings. Returns true when it worked.
  async saveMany(values) {
    try {
      await chrome.storage.sync.set(values);
      UI.toast("Saved");
      return true;
    } catch (err) {
      console.error(UI.tag, "save failed", err);
      bxLogError("save settings", err);
      UI.toast("Couldn't save (storage problem)", "error");
      return false;
    }
  },
  save(key, value) {
    return UI.saveMany({ [key]: value });
  },

  pill(text, kind = "") {
    return UI.el("span", kind ? `pill pill--${kind}` : "pill", text);
  },

  empty(text) {
    return UI.el("div", "empty", text);
  },

  // A card with a header (title + tools area) and a body.
  card(title, hint = "") {
    const card = UI.el("section", "card");
    const head = UI.el("div", "card-head");
    const text = UI.el("div");
    text.append(UI.el("h2", "card-title", title));
    if (hint) text.append(UI.el("div", "hint", hint));
    const tools = UI.el("div", "group-tools");
    head.append(text, tools);
    const body = UI.el("div", "card-body");
    card.append(head, body);
    return { card, head, body, tools };
  },

  // A toggle switch. onChange(checked) runs when it is clicked.
  switchEl(checked, onChange, label = "") {
    const wrap = UI.el("span", "switch");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!checked;
    if (label) input.setAttribute("aria-label", label);
    input.addEventListener("change", () => onChange(input.checked));
    wrap.append(input, UI.el("span", "switch-track"));
    return wrap;
  },

  // One settings row built from a SETTINGS_SCHEMA item. Saves automatically.
  control(item, value, onSaved) {
    const row = UI.el(item.type === "toggle" ? "label" : "div", "setting");
    row.dataset.search = `${item.label} ${item.hint || ""}`.toLowerCase();
    const text = UI.el("div", "setting-text");
    text.append(UI.el("div", "setting-label", item.label));
    if (item.hint) text.append(UI.el("div", "hint", item.hint));
    const ctl = UI.el("div", "setting-control");

    const commit = async (v) => {
      if ((await UI.save(item.key, v)) && onSaved) onSaved(item.key, v);
    };

    if (item.type === "toggle") {
      ctl.append(UI.switchEl(value, commit, item.label));
    } else if (item.type === "color") {
      const input = UI.el("input", "color");
      input.type = "color";
      input.value = value;
      input.addEventListener("change", () => commit(input.value));
      ctl.append(input);
    } else if (item.type === "range") {
      const input = UI.el("input");
      input.type = "range";
      input.min = item.min;
      input.max = item.max;
      input.step = item.step;
      input.value = value;
      const out = UI.el("output", "", String(value));
      input.addEventListener("input", () => (out.textContent = input.value));
      input.addEventListener("change", () => commit(Number(input.value)));
      ctl.append(input, out);
    } else if (item.type === "text") {
      const input = UI.el("input", "input");
      input.type = "text";
      input.maxLength = 200;
      input.value = value;
      input.addEventListener("change", () => commit(input.value.trim()));
      ctl.append(input);
    } else if (item.type === "select") {
      const select = UI.el("select", "select");
      for (const o of item.options) {
        const opt = UI.el("option", "", o.label);
        opt.value = o.value;
        select.append(opt);
      }
      select.value = value;
      select.addEventListener("change", () => commit(select.value));
      ctl.append(select);
    }

    row.append(text, ctl);
    return row;
  },

  // Where a "recently viewed" entry points. Ids must be digits.
  RECENT_LABELS: { game: "Game", item: "Item", user: "Profile", group: "Group" },
  recentUrl(type, id) {
    if (!/^\d+$/.test(String(id))) return null;
    const map = {
      game: `https://www.roblox.com/games/${id}`,
      item: `https://www.roblox.com/catalog/${id}`,
      user: `https://www.roblox.com/users/${id}/profile`,
      group: `https://www.roblox.com/groups/${id}`,
    };
    return map[type] || null;
  },

  // Applies your accent color to the page (the whole look follows tokens.css).
  applyAccent(color) {
    if (/^#[0-9a-fA-F]{6}$/.test(color)) document.documentElement.style.setProperty("--bx-accent", color);
  },

  // Opens a page of the extension (the launcher, the dashboard).
  openHub(hash = "") {
    chrome.runtime.sendMessage({ type: "openHub", hash }).catch(() => {
      chrome.tabs.create({ url: chrome.runtime.getURL("pages/launcher.html" + hash) });
    });
  },
};
