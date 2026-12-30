// SPDX-License-Identifier: AGPL-3.0-or-later
// Rise and Grin for Windows: shows the app (www) in a window that NVDA, JAWS and Narrator can read, and makes it
// start when you log in. It never uses the internet. Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const { app, BrowserWindow, Menu, ipcMain, session } = require("electron");
const path = require("path"), fs = require("fs");
if (!app.requestSingleInstanceLock()) app.quit();
// Tests only (never set on a real computer): no sound is heard, no speech, and a self-test.
const TEST = process.env.BP_TEST === "1", LOGIN = process.argv.includes("--login"), WIN = process.platform === "win32";
if (TEST) { app.commandLine.appendSwitch("mute-audio"); app.commandLine.appendSwitch("disable-speech-api"); }
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
let win = null, pretend = false;
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// Starting at log-in: the same line in Windows' list of startup programs that the installer writes. Windows' own
// Task Manager can switch it off too, and then this says so. (On Linux, in the tests, it is only pretended.)
const ITEM = { path: process.execPath, args: ["--login"], name: "RiseAndGrin" };
function starts() { return WIN ? app.getLoginItemSettings(ITEM).launchItems.some(i => i.name === ITEM.name && i.enabled) : pretend; }
function setStart(on) { if (WIN) app.setLoginItemSettings(Object.assign({ openAtLogin: on, enabled: on }, ITEM)); else pretend = on; return starts(); }
// The zip has no installer, so the first start switches it on. After that, your choice is never changed.
function firstStart() { const mark = path.join(app.getPath("userData"), "start-was-set"); if (fs.existsSync(mark)) return; fs.writeFileSync(mark, "yes\n"); if (!starts()) setStart(true); }

ipcMain.on("reader", e => { e.returnValue = app.accessibilitySupportEnabled; });
ipcMain.on("test", e => { e.returnValue = TEST; });
ipcMain.on("login", e => { e.returnValue = LOGIN; });
ipcMain.on("starts", e => { e.returnValue = starts(); });
ipcMain.handle("startSet", (_e, on) => setStart(on === true));
ipcMain.handle("quit", () => { app.quit(); });
ipcMain.handle("shot", async (_e, name) => { if (!TEST || !process.env.BP_SHOTS || !/^[\w-]+$/.test(name)) return; const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(process.env.BP_SHOTS, name + ".png"), img.toPNG()); });
if (WIN) app.setAppUserModelId("org.sona.RiseAndGrin");
app.whenReady().then(() => {
  try { firstStart(); } catch (e) { console.log("start at log-in: " + e); }
  session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(file|blob|data|devtools):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "&File", submenu: [{ role: "quit", label: "E&xit" }] },
    { label: "&Edit", submenu: [{ role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    { label: "&View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "togglefullscreen" }] }
  ]));
  win = new BrowserWindow({ width: 880, height: 860, title: "Rise and Grin", icon: path.join(__dirname, "icon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  if (TEST) win.webContents.on("console-message", e => { if (e.level === "error" || e.level === "warning") console.log("SELFTEST console: " + e.message); });
  win.loadFile(path.join(__dirname, "www", "index.html"));
  if (TEST && process.env.BP_SELFTEST) win.webContents.on("did-finish-load", () => {
    const end = (text, code) => { console.log("SELFTEST " + text); if (process.env.BP_RESULT) fs.writeFileSync(process.env.BP_RESULT, "SELFTEST " + text + "\n"); app.exit(code); };
    win.webContents.executeJavaScript("window.appSelfTest()", true).then(r => end(r, 0), e => end("FAILED " + e, 1));
  });
});
app.on("window-all-closed", () => app.quit());
