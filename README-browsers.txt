BLOXTRA: HOW TO INSTALL
=======================

CHROME, BRAVE, OPERA (Chromium browsers)
  1. Extract the zip.
  2. Open chrome://extensions and turn on Developer mode.
  3. Click "Load unpacked" and pick the folder that contains manifest.json.

MICROSOFT EDGE
  Edge runs Chrome extensions as they are, so no changes are needed.
  1. Extract the zip.
  2. Open edge://extensions and turn on Developer mode.
  3. Click "Load unpacked" and pick the folder that contains manifest.json.

FIREFOX (experimental, not tested by the author)
  Firefox needs a slightly different manifest. It is included as manifest.firefox.json.
  1. Extract the zip.
  2. In the extracted folder, rename manifest.json to manifest.chrome.json,
     then rename manifest.firefox.json to manifest.json.
  3. Open about:debugging#/runtime/this-firefox and click "Load Temporary Add-on...",
     then pick the manifest.json file.
  4. Open about:addons, click Bloxtra, open the Permissions tab and allow the
     site access it asks for (Firefox does not grant it automatically).
  Temporary add-ons disappear when Firefox closes, so repeat step 3 after a restart.
  A permanent install needs the add-on to be signed by Mozilla.

IF SOMETHING GOES WRONG
  Open the extension's page in chrome://extensions and click "Errors", or press F12 on a
  Roblox page and look for lines starting with [Bloxtra] in the Console.
