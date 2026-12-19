// Runs in Play Now's in-app browser view (GeForce NOW / Microsoft Store), in an isolated world.
// It only READS the controller state to notice SELECT + START and hand control back to Play Now.
// It does not touch the page, its scripts, its login or its stream.
"use strict";
const { ipcRenderer } = require("electron");

let held = false;
setInterval(() => {
  if (document.visibilityState !== "visible" || !navigator.getGamepads) return;
  let chord = false;
  for (const p of navigator.getGamepads()) {
    if (p && p.connected && p.buttons[8]?.pressed && p.buttons[9]?.pressed) chord = true;
  }
  if (chord && !held) ipcRenderer.send("playnow:service-chord");
  held = chord;
}, 60);
