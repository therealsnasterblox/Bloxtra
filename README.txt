BLOXTRA LAUNCHER  (version 0.7.0)
=================================
No build tools, no npm, no bundler. Every file is plain text you can edit in Notepad.


1. FOLDER AND FILE LIST
-----------------------
Bloxtra/
  manifest.json            Tells the browser what the extension is (Chrome / Edge / Brave)
  manifest.firefox.json    Same thing for Firefox (see section 5)
  background.js            Background worker: alerts, history, opening the launcher
  icon128.png              The extension icon (also used in notifications)
  README.txt               This file

  core/                    Shared code used everywhere
    theme-data.js          The built-in themes (colors only)
    settings.js            Every setting + default, the settings list, backup validation
    themes.js              Turns a theme into CSS and applies it to Roblox pages
    common.js              Shared helpers for the panels on Roblox pages

  content/                 Code that runs on Roblox pages
    dock.js                The floating launcher dock (round Bloxtra button)
    game.js  item.js  profile.js  friends.js  group.js  trades.js  pins.js
                           One file per page type (the panels you see on Roblox)
    qol.js                 Hide ads / sponsored tiles, site accent color
    main.js                Starts the right feature for the page you are on

  pages/                   Bloxtra's own screens
    launcher.html          THE LAUNCHER HUB (sidebar + tabs)
    launcher.js            Sidebar, tab switching, crash protection
    ui.js                  Small helpers (toggles, toasts, safe saving)
    tabs/home.js           Home tab: status at a glance, quick actions
    tabs/features.js       Features tab: every switch, search, All on / All off
    tabs/themes.js         Themes tab: picker, "My theme" editor, custom CSS
    tabs/library.js        Library tab: watchlist, tracked games, pins
    tabs/tools.js          Tools tab: backup, reset, diagnostics
    popup.html  popup.js   The toolbar popup (compact launcher)
    dashboard.html  dashboard.js    Creator dashboard

  css/                     ALL styling lives here
    tokens.css             Colors, sizes, fonts: change the whole look from this one file
    base.css               Buttons, switches, cards, inputs for Bloxtra's own pages
    launcher.css           Launcher layout (sidebar, status cards, lists)
    popup.css              Toolbar popup
    dashboard.css          Creator dashboard
    dock.css               The floating dock
    panels.css             The panels shown on Roblox pages


2. HOW TO INSTALL (Chrome, Edge, Brave)
---------------------------------------
 1. Extract the zip. You get a folder called Bloxtra.
 2. Open  chrome://extensions   (Edge: edge://extensions)  and turn on Developer mode.
 3. Click "Load unpacked" and pick the folder that DIRECTLY contains manifest.json.
    (If you see a Bloxtra folder inside a Bloxtra folder, pick the inner one.)
 4. The launcher opens by itself the first time. Later: click the Bloxtra icon in the
    toolbar (popup), or use the round Bloxtra button on any Roblox page.
 Tip: pin the extension: puzzle-piece icon in the toolbar, then the pin next to Bloxtra.


3. EDITING IN NOTEPAD (and saving without ".txt")
-------------------------------------------------
 - To change a file: right-click it > Open with > Notepad. Edit. Press Ctrl+S.
 - To create a NEW file: File > Save As, then
     * set "Save as type" to "All Files (*.*)"
     * set "Encoding" to UTF-8
     * type the full name with its extension, e.g.  mytab.js   (put it in quotes
       "mytab.js" if Notepad insists on adding .txt)
 - Make sure Windows shows real file endings: File Explorer > View > Show > File name
   extensions. If you ever see  game.js.txt  rename it to  game.js .
 - After saving, go to chrome://extensions and click the circular refresh arrow on the
   Bloxtra card, then reload the Roblox tab (or reopen the launcher).

 Where to change things
   Colors / sizes / fonts of everything ........ css/tokens.css
   Launcher look (sidebar, cards) .............. css/launcher.css
   Dock look .................................... css/dock.css
   A switch or its default value ................ core/settings.js  (BLOXTRA_DEFAULTS and SETTINGS_SCHEMA)
   Which switches the dock shows ................ content/dock.js    (DOCK_TOGGLES near the top)
   Which switches the popup shows ............... pages/popup.js     (POPUP_TOGGLES near the top)
   A new theme .................................. core/theme-data.js (copy an entry, change colors)
   A new launcher tab ........................... create pages/tabs/mytab.js (copy tabs/tools.js as a
                                                   start), add a <script src="tabs/mytab.js"> line to
                                                   pages/launcher.html. The sidebar updates itself.
   Settings shown on the Features tab ........... add an entry in SETTINGS_SCHEMA (core/settings.js)


4. IF SOMETHING DOES NOT WORK
-----------------------------
 Start with the launcher: open it, then Tools > Diagnostics. Bloxtra writes the problems it
 caught there (with the time and where it happened). "Copy debug info" copies everything
 useful, so you can paste it to whoever is helping you.

 Then check the browser's own tools:
   a) Extension won't load / red "Errors" button on chrome://extensions
        Click Errors. The first line says which file and which line. The usual cause is a
        file saved as .txt, a file in the wrong folder, or a typo from editing.
   b) A panel or the dock is missing on Roblox
        Press F12 on the Roblox page > Console tab. Look for lines starting with [Bloxtra].
        (Tip: type  Bloxtra  in the Console filter box.)
   c) Background things (alerts, history, notifications)
        chrome://extensions > Bloxtra > "service worker" link > Console tab.
   d) The launcher or popup itself
        Right-click the page > Inspect > Console. For the popup: right-click the toolbar
        icon > Inspect popup.
   e) Notifications don't appear
        Check Windows: Settings > System > Notifications (and Focus assist / Do not disturb).

 Good to know
   - One failing feature never stops the rest: every feature, launcher tab and the dock is
     wrapped so an error shows up as a message and in the log instead of breaking the page.
   - Your choices are saved by the browser automatically (settings sync with your
     browser account; lists like watchlist and pins stay on this computer). Use
     Tools > Backup to keep a copy.
   - Roblox changes its website now and then. If a theme or an ad filter stops working on
     part of a page, the selectors to adjust are at the top of core/themes.js and
     content/qol.js.


5. OTHER BROWSERS
-----------------
 Microsoft Edge: works as is (see section 2, use edge://extensions).
 Firefox (experimental, not tested by the author):
   1. In the Bloxtra folder rename  manifest.json  to  manifest.chrome.json
      then rename  manifest.firefox.json  to  manifest.json
   2. Open about:debugging#/runtime/this-firefox > "Load Temporary Add-on..." > pick manifest.json
   3. about:addons > Bloxtra > Permissions: allow the site access it asks for.
   Temporary add-ons disappear when Firefox closes. A permanent install needs Mozilla signing.
