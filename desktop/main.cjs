// Play Now for Windows — Electron main process.
//
// 1. Starts Play Now's own server (the Node build of the TanStack Start app, in ./server) on
//    127.0.0.1, inside the app. Nothing depends on Lovable: the server talks only to the official
//    services (Microsoft/Xbox, Steam, NVIDIA, YouTube…), exactly like the hosted version did.
// 2. Opens one full-screen window on that local address. Profiles, settings and the Xbox sign-in
//    persist in the window's storage under %APPDATA%\Play Now.
// 3. Exposes a tiny bridge (preload.cjs): quit, real disk space, and an in-app browser view for
//    official sites that refuse to be framed (GeForce NOW, Microsoft Store checkout).
"use strict";

const { app, BrowserWindow, WebContentsView, ipcMain, shell, session, utilityProcess, Menu, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const http = require("node:http");

const APP_ID = "com.playnow.desktop";
// Fixed port: the window's storage (profiles, settings, Xbox sign-in) is tied to this address.
const PREFERRED_PORT = 47615;
const ICON = path.join(__dirname, "build", process.platform === "win32" ? "icon.ico" : "icon.png");
const SERVICES_PARTITION = "persist:playnow-services";

app.setAppUserModelId(APP_ID);
// The stream page starts audio without a click (the web version showed "Ativar som" for this).
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

let logFile = null;
function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.map((p) => (p instanceof Error ? p.stack || p.message : String(p))).join(" ")}\n`;
  try {
    if (!logFile) {
      const dir = path.join(app.getPath("userData"), "logs");
      fs.mkdirSync(dir, { recursive: true });
      logFile = path.join(dir, "main.log");
      if (fs.existsSync(logFile) && fs.statSync(logFile).size > 2_000_000) fs.rmSync(logFile);
    }
    fs.appendFileSync(logFile, line);
  } catch {
    // logging must never break the app
  }
  if (!app.isPackaged) process.stdout.write(line);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

/* ---------------- local server ---------------- */

let serverProcess = null;
let origin = "";

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, "127.0.0.1");
  });
}

async function pickPort() {
  for (let p = PREFERRED_PORT; p < PREFERRED_PORT + 10; p++) if (await portFree(p)) return p;
  return 0;
}

function waitForServer(url, timeoutMs) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) reject(new Error("O servidor local do Play Now não respondeu."));
        else setTimeout(tick, 150);
      });
      req.setTimeout(2000, () => req.destroy());
    };
    tick();
  });
}

async function startServer() {
  const entry = path.join(__dirname, "server", "server", "index.mjs");
  if (!fs.existsSync(entry)) throw new Error(`Servidor não encontrado em ${entry}`);
  const port = await pickPort();
  if (!port) throw new Error(`As portas ${PREFERRED_PORT}–${PREFERRED_PORT + 9} estão ocupadas por outro programa.`);
  if (port !== PREFERRED_PORT) log(`porta ${PREFERRED_PORT} ocupada; usando ${port} (dados salvos ficam separados nesta porta)`);
  serverProcess = utilityProcess.fork(entry, [], {
    serviceName: "Play Now Server",
    stdio: "pipe",
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", NITRO_HOST: "127.0.0.1", NITRO_PORT: String(port), NODE_ENV: "production" },
  });
  serverProcess.stdout?.on("data", (d) => log("[server]", String(d).trimEnd()));
  serverProcess.stderr?.on("data", (d) => log("[server:err]", String(d).trimEnd()));
  serverProcess.on("exit", (code) => {
    log("servidor encerrado, código", code);
    serverProcess = null;
    if (!quitting) {
      dialog.showErrorBox("Play Now", "O servidor interno do Play Now parou. O aplicativo será reiniciado.");
      app.relaunch();
      app.exit(1);
    }
  });
  origin = `http://127.0.0.1:${port}`;
  await waitForServer(`${origin}/`, 30_000);
  log("servidor pronto em", origin);
}

/* ---------------- main window ---------------- */

let mainWindow = null;
let quitting = false;

const isOwnUrl = (url) => {
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
};
const isWeb = (url) => /^https?:\/\//i.test(url);

function createWindow() {
  mainWindow = new BrowserWindow({
    title: "Play Now",
    icon: ICON,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: "#0b0f1a",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Keeps controller polling and the stream at full speed.
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  Menu.setApplicationMenu(null);
  mainWindow.once("ready-to-show", () => mainWindow?.show());

  const wc = mainWindow.webContents;
  // Popups: Steam's official sign-in and Microsoft pages open as in-app windows (window.opener kept
  // so the Steam callback reaches Play Now). Other protocols (steam://) go to Windows.
  wc.setWindowOpenHandler(({ url }) => {
    if (!isWeb(url)) {
      void shell.openExternal(url);
      return { action: "deny" };
    }
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        parent: mainWindow,
        width: 980,
        height: 820,
        autoHideMenuBar: true,
        icon: ICON,
        backgroundColor: "#0b0f1a",
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
      },
    };
  });
  wc.on("will-navigate", (e, url) => {
    if (!isWeb(url)) {
      e.preventDefault();
      void shell.openExternal(url);
    }
  });
  wc.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      e.preventDefault();
      mainWindow?.setFullScreen(!mainWindow.isFullScreen());
    }
  });
  wc.on("render-process-gone", (_e, d) => {
    log("render-process-gone", d.reason);
    if (d.reason !== "clean-exit" && !quitting) wc.reload();
  });
  mainWindow.on("resize", layoutServiceView);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  void mainWindow.loadURL(`${origin}/`);
}

/* ---------------- in-app browser for official sites ---------------- */

let serviceView = null;
let serviceInfo = null; // { url, kind, title }

function servicesSession() {
  const ses = session.fromPartition(SERVICES_PARTITION);
  // Same Chromium as Chrome; only the app tokens are removed so official sites see a normal browser.
  ses.setUserAgent(app.userAgentFallback.replace(/\s(Electron|playnow|Play Now)\/[^\s]+/gi, ""));
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(["fullscreen", "pointerLock", "keyboardLock", "media", "clipboard-sanitized-write"].includes(permission)));
  return ses;
}

function layoutServiceView() {
  if (!mainWindow || !serviceView) return;
  const [w, h] = mainWindow.getContentSize();
  serviceView.setBounds({ x: 0, y: 0, width: w, height: h });
}

function sendServiceState() {
  mainWindow?.webContents.send("playnow:service-state", serviceInfo ? { ...serviceInfo, visible: !!serviceView && mainWindow.contentView.children.includes(serviceView) } : null);
}

function hideServiceView() {
  if (!mainWindow || !serviceView) return;
  if (serviceView.webContents.isFullScreen?.()) serviceView.webContents.executeJavaScript("document.exitFullscreen?.().catch(()=>{})", true).catch(() => undefined);
  mainWindow.contentView.removeChildView(serviceView);
  mainWindow.webContents.focus();
  sendServiceState();
}

function showServiceView() {
  if (!mainWindow || !serviceView) return;
  if (!mainWindow.contentView.children.includes(serviceView)) mainWindow.contentView.addChildView(serviceView);
  layoutServiceView();
  serviceView.webContents.focus();
  sendServiceState();
}

function closeServiceView() {
  if (!serviceView) return;
  if (mainWindow) mainWindow.contentView.removeChildView(serviceView);
  serviceView.webContents.close();
  serviceView = null;
  serviceInfo = null;
  mainWindow?.webContents.focus();
  sendServiceState();
}

const SERVICE_HOSTS = {
  geforce: [/(^|\.)geforcenow\.com$/i, /(^|\.)nvidia\.com$/i, /(^|\.)nvidiagrid\.net$/i],
  store: [/(^|\.)xbox\.com$/i, /(^|\.)microsoft\.com$/i, /(^|\.)live\.com$/i, /(^|\.)microsoftonline\.com$/i],
};

function openServiceView(url, kind, title) {
  if (!mainWindow || !isWeb(url) || !SERVICE_HOSTS[kind] || !SERVICE_HOSTS[kind].some((re) => re.test(new URL(url).hostname))) return false;
  if (serviceView && serviceInfo?.kind === kind) {
    if (serviceInfo.url !== url) void serviceView.webContents.loadURL(url);
    serviceInfo = { url, kind, title };
    showServiceView();
    return true;
  }
  closeServiceView();
  serviceView = new WebContentsView({
    webPreferences: {
      session: servicesSession(),
      preload: path.join(__dirname, "service-preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  serviceView.setBackgroundColor("#000000");
  serviceInfo = { url, kind, title };
  const vwc = serviceView.webContents;
  vwc.setWindowOpenHandler(({ url: u }) => {
    if (isWeb(u)) void vwc.loadURL(u);
    else void shell.openExternal(u);
    return { action: "deny" };
  });
  // Ctrl+Shift+H (or SELECT + START on a controller, see service-preload.cjs) returns to Play Now.
  vwc.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.control && input.shift && input.key.toLowerCase() === "h") {
      e.preventDefault();
      hideServiceView();
    }
  });
  vwc.on("render-process-gone", () => closeServiceView());
  void vwc.loadURL(url);
  showServiceView();
  return true;
}

/* ---------------- bridge ---------------- */

async function diskInfo() {
  const targets = [
    { role: "app", dir: path.dirname(app.getPath("exe")) },
    { role: "data", dir: app.getPath("userData") },
  ];
  const seen = new Map();
  for (const t of targets) {
    const root = path.parse(t.dir).root || t.dir;
    const key = root.toUpperCase();
    if (seen.has(key)) {
      seen.get(key).roles.push(t.role);
      continue;
    }
    try {
      const s = await fs.promises.statfs(root);
      const total = Number(s.blocks) * Number(s.bsize);
      const free = Number(s.bavail) * Number(s.bsize);
      seen.set(key, { drive: root.replace(/\\$/, ""), roles: [t.role], path: t.dir, total, free, used: Math.max(0, total - Number(s.bfree) * Number(s.bsize)) });
    } catch (e) {
      log("statfs falhou", root, e);
    }
  }
  let appSize = null;
  try {
    appSize = await dirSize(path.dirname(app.getPath("exe")));
  } catch {
    appSize = null;
  }
  return { drives: [...seen.values()], appSize, installDir: path.dirname(app.getPath("exe")) };
}

async function dirSize(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    for (const ent of await fs.promises.readdir(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) stack.push(p);
      else if (ent.isFile()) total += (await fs.promises.stat(p)).size;
    }
  }
  return total;
}

function registerIpc() {
  const fromMain = (e) => e.senderFrame && isOwnUrl(e.senderFrame.url);
  ipcMain.handle("playnow:info", (e) => {
    if (!fromMain(e)) return null;
    return { version: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, platform: process.platform, arch: process.arch };
  });
  ipcMain.handle("playnow:quit", (e) => {
    if (!fromMain(e)) return false;
    quitting = true;
    setTimeout(() => app.quit(), 50);
    return true;
  });
  ipcMain.handle("playnow:disk", (e) => (fromMain(e) ? diskInfo() : null));
  ipcMain.handle("playnow:fullscreen", (e, on) => {
    if (!fromMain(e) || !mainWindow) return false;
    if (typeof on === "boolean") mainWindow.setFullScreen(on);
    return mainWindow.isFullScreen();
  });
  ipcMain.handle("playnow:service-open", (e, a) => (fromMain(e) && a && typeof a.url === "string" ? openServiceView(a.url, String(a.kind), String(a.title ?? "")) : false));
  ipcMain.handle("playnow:service-show", (e) => (fromMain(e) ? (showServiceView(), true) : false));
  ipcMain.handle("playnow:service-hide", (e) => (fromMain(e) ? (hideServiceView(), true) : false));
  ipcMain.handle("playnow:service-close", (e) => (fromMain(e) ? (closeServiceView(), true) : false));
  ipcMain.handle("playnow:service-state", (e) => (fromMain(e) ? (serviceInfo ? { ...serviceInfo, visible: !!serviceView && !!mainWindow?.contentView.children.includes(serviceView) } : null) : null));
  // From the in-app browser view: SELECT + START pressed on a controller.
  ipcMain.on("playnow:service-chord", (e) => {
    if (serviceView && e.sender === serviceView.webContents) hideServiceView();
  });
}

/* ---------------- lifecycle ---------------- */

app.whenReady().then(async () => {
  log("Play Now", app.getVersion(), "Electron", process.versions.electron);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(isOwnUrl(wc.getURL()) && ["fullscreen", "pointerLock", "keyboardLock", "media", "notifications", "clipboard-sanitized-write"].includes(permission));
  });
  registerIpc();
  try {
    await startServer();
  } catch (e) {
    log(e);
    dialog.showErrorBox("Play Now", `Não foi possível iniciar o Play Now.\n\n${e instanceof Error ? e.message : String(e)}`);
    quitting = true;
    app.quit();
    return;
  }
  createWindow();
});

app.on("before-quit", () => {
  quitting = true;
});
app.on("window-all-closed", () => {
  quitting = true;
  app.quit();
});
app.on("will-quit", () => {
  try {
    serverProcess?.kill();
  } catch {
    // already gone
  }
});
