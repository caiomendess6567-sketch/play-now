// Bridge between the Play Now page and the Windows app. Only these calls exist; the page never
// gets Node.js or file-system access.
"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("playnowDesktop", {
  isDesktop: true,
  info: () => ipcRenderer.invoke("playnow:info"),
  quit: () => ipcRenderer.invoke("playnow:quit"),
  disk: () => ipcRenderer.invoke("playnow:disk"),
  fullscreen: (on) => ipcRenderer.invoke("playnow:fullscreen", on),
  openService: (url, kind, title) => ipcRenderer.invoke("playnow:service-open", { url, kind, title }),
  showService: () => ipcRenderer.invoke("playnow:service-show"),
  hideService: () => ipcRenderer.invoke("playnow:service-hide"),
  closeService: () => ipcRenderer.invoke("playnow:service-close"),
  serviceState: () => ipcRenderer.invoke("playnow:service-state"),
  onServiceState: (cb) => {
    const fn = (_e, s) => cb(s);
    ipcRenderer.on("playnow:service-state", fn);
    return () => ipcRenderer.removeListener("playnow:service-state", fn);
  },
});
