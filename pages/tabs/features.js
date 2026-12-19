// Features tab: every on/off switch and setting, grouped, searchable, auto-saved.
(function () {
  LAUNCHER_TABS.push({
    id: "features",
    label: "Features",
    icon: "☰",
    order: 2,
    title: "Features",
    subtitle: "Turn features on or off. Changes save automatically and apply to open Roblox tabs right away.",

    async render(root, api) {
      const settings = await getSettings();
      const groups = SETTINGS_SCHEMA.filter((g) => g.tab !== "themes");

      // ----- Search bar -----
      const toolbar = UI.el("div", "toolbar");
      const search = UI.el("input", "input");
      search.type = "search";
      search.placeholder = "Search features (e.g. alerts, servers, friends)";
      search.setAttribute("aria-label", "Search features");
      toolbar.append(search);
      const stack = UI.el("div", "stack");
      const none = UI.empty("No features match your search.");
      none.hidden = true;
      root.append(toolbar, stack, none);

      // ----- One card per group -----
      const cards = [];
      for (const group of groups) {
        const { card, tools, body } = UI.card(group.group);
        const toggles = group.items.filter((i) => i.type === "toggle");

        const count = UI.pill("");
        const updateCount = () => {
          const on = toggles.filter((t) => settings[t.key]).length;
          count.textContent = `${on} of ${toggles.length} on`;
          count.className = on ? "pill pill--ok" : "pill";
        };
        if (toggles.length) {
          updateCount();
          tools.append(count);
        }
        if (toggles.length > 1) {
          for (const [label, value] of [["All on", true], ["All off", false]]) {
            const b = UI.el("button", "btn btn--sm btn--ghost", label);
            b.addEventListener("click", async () => {
              const values = Object.fromEntries(toggles.map((t) => [t.key, value]));
              if (await UI.saveMany(values)) api.refresh();
            });
            tools.append(b);
          }
        }

        const rows = group.items.map((item) =>
          UI.control(item, settings[item.key], (key, v) => {
            settings[key] = v;
            updateCount();
          })
        );
        body.append(...rows);
        stack.append(card);
        cards.push({ card, rows, title: group.group.toLowerCase() });
      }

      // ----- Search filter -----
      search.addEventListener("input", () => {
        const q = search.value.trim().toLowerCase();
        let shown = 0;
        for (const c of cards) {
          const groupMatch = q && c.title.includes(q);
          let visible = 0;
          for (const row of c.rows) {
            const match = !q || groupMatch || row.dataset.search.includes(q);
            row.hidden = !match;
            if (match) visible++;
          }
          c.card.hidden = visible === 0;
          shown += visible;
        }
        none.hidden = shown > 0;
      });
    },
  });
})();
