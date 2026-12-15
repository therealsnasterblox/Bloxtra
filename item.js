// ---------- CONFIG ----------
const ITEM_CONFIG = {
  panelPosition: { bottom: "16px", right: "16px" },
};
const ITEM_PATH = bxPath("catalog");

async function itemLoadResale(assetId) {
  // Only limiteds have resale data; anything else answers with an error.
  try {
    return await getJson(`https://economy.roblox.com/v1/assets/${assetId}/resale-data`);
  } catch {
    return null;
  }
}

// Price alert controls. The background worker does the actual price checks.
async function itemRenderWatch(box, id, name) {
  box.textContent = "";
  const list = await getWatchlist();
  const entry = list[id];
  const status = makeStatus();
  const input = makeInput("number", "Alert when price is at or below (R$)");
  input.min = "1";
  if (entry) input.value = entry.target;

  if (entry) {
    box.append(makeRow("Watching", `alert at ${fmt(entry.target)} R$ or less`));
    if (entry.lastPrice != null) box.append(makeRow("Last seen price", `${fmt(entry.lastPrice)} R$`));
  }
  box.append(input);

  const saveAlert = async () => {
    const target = Math.floor(Number(input.value));
    if (!(target > 0)) {
      status.textContent = "Enter a price above 0.";
      return;
    }
    const current = await getWatchlist();
    const prev = current[id];
    current[id] = {
      name,
      target,
      added: prev?.added ?? Date.now(),
      lastPrice: prev?.lastPrice ?? null,
      lastChecked: prev?.lastChecked ?? null,
      alerted: false,
    };
    await saveWatchlist(current);
    chrome.runtime.sendMessage({ type: "checkWatchlistNow" }).catch(() => {});
    itemRenderWatch(box, id, name);
  };
  box.append(makeButton(entry ? "Update alert" : "Watch item", saveAlert));

  if (entry) {
    box.append(
      makeButton("Stop watching", async () => {
        const current = await getWatchlist();
        delete current[id];
        await saveWatchlist(current);
        itemRenderWatch(box, id, name);
      })
    );
  }
  box.append(status);
}

BX_FEATURES.push({
  id: "item",
  match: (path) => ITEM_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showItemPanel) return;
    const id = location.pathname.match(ITEM_PATH)[1];

    const d = await getJson(`https://economy.roblox.com/v2/assets/${id}/details`);
    const limited = d.IsLimited || d.IsLimitedUnique;
    const resale = limited && settings.showPriceHistory ? await itemLoadResale(id) : null;
    const panel = await createPanel("bloxtra-item", "Item", ITEM_CONFIG.panelPosition, settings);
    bxRecordRecent("item", id, d.Name, settings);

    const title = document.createElement("b");
    title.textContent = d.Name;
    panel.body.append(title);

    const price = d.IsForSale
      ? d.PriceInRobux === 0
        ? "Free"
        : `${fmt(d.PriceInRobux)} R$`
      : "Off sale";
    panel.body.append(makeRow("Price", price));
    if (d.Sales != null) panel.body.append(makeRow("Sales", fmt(d.Sales)));
    if (limited) {
      panel.body.append(makeRow("Type", d.IsLimitedUnique ? "Limited U" : "Limited"));
      if (d.Remaining != null) panel.body.append(makeRow("Remaining", fmt(d.Remaining)));
    }
    if (d.Created) panel.body.append(makeRow("Created", fmtDate(d.Created)));
    if (d.Updated) panel.body.append(makeRow("Updated", fmtDate(d.Updated)));

    if (resale) {
      if (resale.recentAveragePrice != null) {
        panel.body.append(makeRow("Recent avg price", `${fmt(resale.recentAveragePrice)} R$`));
        if (d.IsForSale && d.PriceInRobux > 0) {
          const diff = ((d.PriceInRobux - resale.recentAveragePrice) / resale.recentAveragePrice) * 100;
          panel.body.append(makeRow("Price vs recent avg", `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}%`));
        }
      }
      if (resale.originalPrice) panel.body.append(makeRow("Original price", `${fmt(resale.originalPrice)} R$`));

      const pts = (resale.priceDataPoints || [])
        .map((p) => ({ t: Date.parse(p.date), v: p.value }))
        .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v))
        .sort((a, b) => a.t - b.t);
      if (pts.length >= 2) {
        const vals = pts.map((p) => p.v);
        panel.body.append(
          makeLineChart(
            pts,
            `Low ${fmt(Math.min(...vals))} · High ${fmt(Math.max(...vals))} · ${fmtDate(pts[0].t)} to ${fmtDate(pts[pts.length - 1].t)}`
          )
        );
      }
    }

    const status = makeStatus();
    panel.body.append(makeButton("Copy Asset ID", () => copyText(id, status, "Asset ID")), status);

    if (settings.showWatchlist) {
      const watchBox = document.createElement("div");
      watchBox.style.cssText = "margin-top:8px;padding-top:6px;border-top:1px solid #3a3d44";
      panel.body.append(watchBox);
      await itemRenderWatch(watchBox, id, d.Name);
    }

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
  },
});
