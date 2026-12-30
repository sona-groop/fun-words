// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// Rise and Grin for Windows: the only things the window may ask of Windows.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("AppHost", {
  platform: "windows",
  login: ipcRenderer.sendSync("login"),
  test: ipcRenderer.sendSync("test"),
  screenReader: () => ipcRenderer.sendSync("reader"),
  starts: () => ipcRenderer.sendSync("starts"),
  startSet: on => ipcRenderer.invoke("startSet", on),
  shot: name => ipcRenderer.invoke("shot", name),
  quit: () => ipcRenderer.invoke("quit")
});
