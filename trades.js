// Trade helper. READ ONLY: it only looks at your trades and never sends,
// accepts, declines or counters anything.
//
// Roblox is moving its trade API to a new version, so this tries the old
// details endpoint first and the new one second. If a trade can't be read, the
// row says so. Item values come from each item's recent average price (RAP).
const TRADES_CONFIG = {
  panelPosition: { top: "80px", right: "16px" },
  width: 350,
  maxTrades: 10,     // trades loaded per tab
  delayMs: 400,      // pause between trade requests (avoids rate limits)
  robuxFactor: 0.7,  // Robux you receive are counted at this share (assumed trade fee; use 1 to ignore it)
};
const TRADES_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?trades(?:\/|$)/;

async function tradesFetchDetail(id) {
  try {
    return await getJson(`https://trades.roblox.com/v1/trades/${id}`);
  } catch (v1err) {
    return await getJson(`https://trades.roblox.com/v2/trades/${id}`); // throws if this fails too
  }
}

// Adds up one side of a trade. Handles the item list living under different names.
function tradesOfferTotals(offer) {
  const list =
    [offer?.userAssets, offer?.items, offer?.collectibleItems, offer?.assets].find(Array.isArray) || [];
  let rap = 0;
  let unknown = 0;
  for (const it of list) {
    const v = Number(it.recentAveragePrice ?? it.rap);
    if (Number.isFinite(v) && v > 0) rap += v;
    else unknown++;
  }
  return { rap, robux: Number(offer?.robux) || 0, items: list.length, unknown };
}

// Compares both sides. "give" is what you send, "get" is what you receive.
function tradesEvaluate(detail, myId, settings) {
  const offers = detail.offers || [];
  const mine = offers.find((o) => o.user?.id === myId) || offers[0];
  const theirs = offers.find((o) => o !== mine) || {};
  const give = tradesOfferTotals(mine);
  const get = tradesOfferTotals(theirs);

  const giveValue = give.rap + give.robux;
  const getValue = get.rap + get.robux * TRADES_CONFIG.robuxFactor;
  const net = getValue - giveValue;
  const pct = giveValue > 0 ? (net / giveValue) * 100 : null;

  let verdict = "Roughly even";
  let bad = false;
  if (pct !== null && pct <= -settings.tradeLopsidedPercent) {
    verdict = "⚠ Lopsided against you";
    bad = true;
  } else if (pct !== null && pct >= settings.tradeLopsidedPercent) {
    verdict = "In your favor";
  }
  return { give, get, giveValue, getValue, net, pct, verdict, bad };
}

function tradesRow(trade, result) {
  const row = document.createElement("div");
  Object.assign(row.style, { borderTop: "1px solid #3a3d44", padding: "6px 0" });
  const name = trade.user?.displayName || trade.user?.name || "Unknown";
  row.append(makeRow("Partner", name));
  if (!result) {
    row.append(makeNote("Couldn't read this trade."));
    return row;
  }
  const r = result;
  const side = (s) => `${fmt(Math.round(s.rap))} RAP${s.robux ? ` + ${fmt(s.robux)} R$` : ""} (${s.items} items${s.unknown ? `, ${s.unknown} without RAP` : ""})`;
  row.append(makeRow("You give", side(r.give)));
  row.append(makeRow("You get", side(r.get)));
  const sign = r.net >= 0 ? "+" : "";
  row.append(makeRow("Net", `${sign}${fmt(Math.round(r.net))}${r.pct === null ? "" : ` (${sign}${r.pct.toFixed(0)}%)`}`));
  const verdict = document.createElement("div");
  verdict.textContent = r.verdict;
  verdict.style.cssText = `font-weight:bold;color:${r.bad ? "#ff6b6b" : "inherit"}`;
  row.append(verdict);
  return row;
}

BX_FEATURES.push({
  id: "trades",
  match: (path) => TRADES_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showTradeHelper) return;
    const panel = await createPanel("bloxtra-trades", "Trades", TRADES_CONFIG.panelPosition, settings, TRADES_CONFIG.width);

    const status = makeStatus();
    const list = document.createElement("div");
    let runId = 0;

    const load = async (kind) => {
      const mine = ++runId;
      list.textContent = "";
      status.textContent = "Loading trades...";
      try {
        const me = await getJson("https://users.roblox.com/v1/users/authenticated");
        const { data } = await getJson(
          `https://trades.roblox.com/v1/trades/${kind}?limit=${TRADES_CONFIG.maxTrades}&sortOrder=Desc`
        );
        if (!data.length) {
          status.textContent = `No ${kind.toLowerCase()} trades.`;
          return;
        }
        for (let i = 0; i < data.length; i++) {
          if (mine !== runId) return; // another tab was opened
          status.textContent = `Reading trade ${i + 1} of ${data.length}...`;
          let result = null;
          try {
            result = tradesEvaluate(await tradesFetchDetail(data[i].id), me.id, settings);
          } catch (err) {
            console.error(BX.tag, "trade failed", data[i].id, err);
            if (String(err.message).startsWith("429")) {
              status.textContent = "Rate limited. Wait a minute and try again.";
              return;
            }
          }
          list.append(tradesRow(data[i], result));
          await sleep(TRADES_CONFIG.delayMs);
        }
        status.textContent = `${data.length} ${kind.toLowerCase()} trades checked.`;
      } catch (err) {
        status.textContent = "Couldn't load trades. Are you logged in?";
        console.error(BX.tag, err);
      }
    };

    panel.body.append(
      makeButton("Inbound", () => load("Inbound")),
      makeButton("Outbound", () => load("Outbound")),
      status,
      list,
      makeNote(`Read only. Robux you receive count at ${Math.round(TRADES_CONFIG.robuxFactor * 100)}% (change robuxFactor in trades.js).`)
    );

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
    await load("Inbound");
  },
});
