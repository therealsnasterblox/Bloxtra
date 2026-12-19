// Themes tab: theme picker, "build your own" editor, theme options, accent color, custom CSS.
(function () {
  const ACCENT_PRESETS = [
    { name: "Blue", color: "#4f7cff" },
    { name: "Violet", color: "#8b6cff" },
    { name: "Forest", color: "#1e9e5a" },
    { name: "Sunset", color: "#e8743b" },
    { name: "Rose", color: "#e0457b" },
  ];
  const DEFAULT_PREVIEW = {
    name: "Default (no theme)",
    vars: { navBg: "#ffffff", pageBg: "#f2f4f5", cardBg: "#ffffff", accent: "#4f7cff" },
  };
  const CUSTOM_CSS_MAX = 50000;

  // One preview card: top bar, page, a box and a button in the theme's colors.
  function previewCard(id, theme, active, onPick) {
    const card = UI.el("button", active ? "theme-card active" : "theme-card");
    const nav = UI.el("div", "theme-preview-nav");
    nav.style.background = theme.vars.navBg; // theme colors are data, so they are set here
    const page = UI.el("div", "theme-preview-page");
    page.style.background = theme.vars.pageBg;
    const box = UI.el("div", "theme-preview-box");
    box.style.background = theme.vars.cardBg;
    const btn = UI.el("div", "theme-preview-btn");
    btn.style.background = theme.vars.accent;
    page.append(box, btn);
    card.append(nav, page, UI.el("div", "theme-name", theme.name));
    card.addEventListener("click", () => onPick(id));
    return card;
  }

  LAUNCHER_TABS.push({
    id: "themes",
    label: "Themes",
    icon: "🎨",
    order: 3,
    title: "Themes",
    subtitle: "Recolor Roblox. Pick a theme, build your own, or schedule a night theme.",

    async render(root) {
      const settings = await getSettings();
      const stored = await UI.guard("read themes", () => chrome.storage.local.get(["customTheme", "customCss"]), {});
      let editor = bxSanitizeCustomTheme(stored.customTheme);
      let activeId = settings.theme;

      // ===== 1. Theme picker =====
      const pick = UI.card("Theme picker", "Best effort: Roblox changes its layout often, so some parts may not be themed. The 2008 and 2012 themes are approximations.");
      const grid = UI.el("div", "theme-grid");
      const drawGrid = () => {
        grid.textContent = "";
        const entries = [["off", DEFAULT_PREVIEW], ...BX_THEME_ORDER.map((id) => [id, BX_THEMES[id]]), ["custom", bxBuildCustomTheme(editor)]];
        for (const [id, theme] of entries) {
          grid.append(
            previewCard(id, theme, id === activeId, async (picked) => {
              if (await UI.save("theme", picked)) {
                activeId = picked;
                drawGrid();
              }
            })
          );
        }
      };
      drawGrid();
      const random = UI.el("button", "btn btn--sm", "Random theme");
      random.addEventListener("click", async () => {
        const pool = BX_THEME_ORDER.filter((id) => id !== activeId);
        const next = pool[Math.floor(Math.random() * pool.length)];
        if (await UI.save("theme", next)) {
          activeId = next;
          drawGrid();
        }
      });
      pick.tools.append(random);
      pick.body.append(grid);

      // ===== 2. Build your own =====
      const build = UI.card("Build your own theme", "Pick colors, then save. It appears in the picker above as “My theme”.");
      const fields = UI.el("div", "editor-grid");
      const drawFields = () => {
        fields.textContent = "";
        for (const [key, label] of BX_CUSTOM_FIELDS) {
          const wrap = UI.el("label", "editor-field");
          const input = UI.el("input", "color");
          input.type = "color";
          input.value = editor.vars[key];
          input.addEventListener("input", () => (editor.vars[key] = input.value));
          wrap.append(UI.el("span", "", label), input);
          fields.append(wrap);
        }
      };
      drawFields();

      const base = UI.el("select", "select");
      for (const id of BX_THEME_ORDER) {
        const o = UI.el("option", "", BX_THEMES[id].name);
        o.value = id;
        base.append(o);
      }
      const copy = UI.el("button", "btn btn--sm", "Copy colors from this preset");
      copy.addEventListener("click", () => {
        const t = BX_THEMES[base.value];
        const radius = parseInt(t.radius, 10);
        editor = bxSanitizeCustomTheme({ dark: t.dark, radius: radius <= 2 ? "0px" : radius <= 8 ? "6px" : "10px", vars: t.vars });
        drawFields();
        dark.querySelector("input").checked = editor.dark;
        radiusSel.value = editor.radius;
      });
      const dark = UI.el("label", "cluster");
      dark.append(UI.switchEl(editor.dark, (v) => (editor.dark = v), "Dark theme"), UI.el("span", "", "Dark theme (also recolors text and inputs)"));
      const radiusSel = UI.el("select", "select");
      for (const [v, l] of [["0px", "Square corners"], ["6px", "Rounded"], ["10px", "Very rounded"]]) {
        const o = UI.el("option", "", l);
        o.value = v;
        radiusSel.append(o);
      }
      radiusSel.value = editor.radius;
      radiusSel.addEventListener("change", () => (editor.radius = radiusSel.value));
      const saveTheme = UI.el("button", "btn btn--primary", "Save and use my theme");
      saveTheme.addEventListener("click", async () => {
        editor = bxSanitizeCustomTheme(editor);
        try {
          await chrome.storage.local.set({ customTheme: editor });
        } catch (err) {
          UI.toast("Couldn't save (storage problem)", "error");
          bxLogError("save theme", err);
          return;
        }
        if (await UI.save("theme", "custom")) {
          activeId = "custom";
          drawGrid();
          UI.toast("My theme saved");
        }
      });
      const presetRow = UI.el("div", "cluster mt-sm");
      presetRow.append(base, copy);
      const saveRow = UI.el("div", "cluster mt-sm");
      saveRow.append(dark, radiusSel, saveTheme);
      build.body.append(presetRow, fields, saveRow);

      // ===== 3. Theme options (night schedule, custom CSS switch) from the settings list =====
      const options = UI.card("Theme options");
      for (const group of SETTINGS_SCHEMA.filter((g) => g.tab === "themes")) {
        for (const item of group.items) options.body.append(UI.control(item, settings[item.key]));
      }

      // ===== 4. Accent color =====
      const accent = UI.card("Accent color", "Used by Bloxtra's own buttons and highlights.");
      const accentItem = SETTINGS_SCHEMA.flatMap((g) => g.items).find((i) => i.key === "accentColor");
      const presets = UI.el("div", "preset-row");
      for (const p of ACCENT_PRESETS) {
        const b = UI.el("button", "btn preset", p.name);
        b.style.background = p.color;
        b.addEventListener("click", async () => {
          if (await UI.save("accentColor", p.color)) {
            UI.applyAccent(p.color);
            accentRow.querySelector("input").value = p.color;
          }
        });
        presets.append(b);
      }
      const accentRow = UI.control(accentItem, settings.accentColor, (_k, v) => UI.applyAccent(v));
      accent.body.append(presets, accentRow);

      // ===== 5. Custom CSS =====
      const css = UI.card("Custom CSS (advanced)", "Your own CSS for Roblox pages. Turn on “Apply my custom CSS” in Theme options to use it.");
      const area = UI.el("textarea", "textarea");
      area.spellcheck = false;
      area.placeholder = "/* example */\nbody { zoom: 0.95; }";
      area.value = stored.customCss || "";
      const saveCss = UI.el("button", "btn btn--primary mt-sm", "Save custom CSS");
      saveCss.addEventListener("click", async () => {
        try {
          await chrome.storage.local.set({ customCss: area.value.slice(0, CUSTOM_CSS_MAX) });
          UI.toast("Custom CSS saved");
        } catch (err) {
          UI.toast("Couldn't save (storage problem)", "error");
          bxLogError("save custom css", err);
        }
      });
      css.body.append(area, saveCss);

      root.append(pick.card, build.card, options.card, accent.card, css.card);
    },
  });
})();
