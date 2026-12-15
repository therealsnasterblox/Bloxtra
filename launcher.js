(function () {
  const BTN_ID = "bloxtra-settings-btn";

  async function syncButton() {
    const s = await getSettings();
    let btn = document.getElementById(BTN_ID);

    if (!s.showSettingsButton) {
      if (btn) btn.remove();
      return;
    }
    if (btn) {
      btn.style.background = bxThemeAccent(s) || s.accentColor;
      return;
    }

    btn = document.createElement("button");
    btn.id = BTN_ID;
    btn.textContent = "Bloxtra Settings";
    Object.assign(btn.style, {
      position: "fixed",
      left: "16px",
      bottom: "16px",
      zIndex: 99998,
      background: bxThemeAccent(s) || s.accentColor,
      color: "#fff",
      border: "none",
      borderRadius: "8px",
      padding: "8px 12px",
      cursor: "pointer",
      font: "13px sans-serif",
      boxShadow: "0 2px 10px rgba(0,0,0,.5)",
    });
    btn.addEventListener("click", openSettings);
    document.body.appendChild(btn);
  }

  syncButton();
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync") syncButton();
  });
})();
