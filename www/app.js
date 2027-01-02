// SPDX-License-Identifier: AGPL-3.0-or-later
// Fun Words for Windows, Android and a web browser. What the app does (grin.js) is shared with Linux; this
// file shows the pages and speaks. Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const $ = id => document.getElementById(id), KEY = "fun-words";
// ---- The host: Windows (Electron), Android, or nothing (a web page)
const host = (() => {
  if (window.AppHost) return window.AppHost;
  const n = window.AppNative;
  if (n) {
    let answer = null; window.appStarted = on => { if (answer) answer(on); answer = null; };
    return { platform: "android", login: false, starts: () => n.starts(), startSet: on => new Promise(res => { answer = res; n.startSet(on); }), screenReader: () => n.isScreenReaderOn() };
  }
  return { platform: "web", login: false, starts: () => false, startSet: () => Promise.resolve(false), screenReader: () => true };
})();
const WINDOWS = host.platform === "windows", ANDROID = host.platform === "android", TEST = !!host.test, LOGIN = !!host.login;
let stored = null; try { stored = JSON.parse(localStorage.getItem(KEY)); } catch (e) { stored = null; }
const G = CG.newApp(stored, { name: host.platform, canQuit: WINDOWS, canStart: WINDOWS || ANDROID, fresh: LOGIN || !WINDOWS, starts: () => host.starts(),
  startLabel: ANDROID ? "Send me a hello when the phone has been turned on" : "Start when I log in" });
function persist() { G.dirty = false; try { localStorage.setItem(KEY, JSON.stringify(G.store)); } catch (e) { console.log("not saved: " + e); } }

// ---- Speaking: your screen reader reads the hidden status line, or the computer's or phone's own voice speaks
const mode = () => G.S.talk === "auto" ? (host.screenReader() ? "reader" : "voice") : G.S.talk;
const spoken = []; let turn = 0, reading = false, odd = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
function status(text) { odd = !odd; $("status").textContent = text + (odd ? "" : "\u00a0"); }
// The computer's voice says one line. It never waits for ever, even when a voice forgets to say that it is done.
function voice(text) {
  if (TEST || !window.speechSynthesis) return wait(TEST ? 5 : 0);
  return new Promise(res => { const u = new SpeechSynthesisUtterance(text); u.rate = G.S.rate; u.lang = "en-US"; const t = setTimeout(res, 4000 + text.length * 140 / G.S.rate); u.onend = u.onerror = () => { clearTimeout(t); res(); }; voice.now = u; speechSynthesis.speak(u); });
}
function hush() { turn++; reading = false; if (ANDROID) window.AppNative.stop(); else if (window.speechSynthesis && !TEST) speechSynthesis.cancel(); }
async function read(lines, login) {
  hush(); const my = turn; reading = true;
  // Right after the log-in, a screen reader may still be starting. It comes first, and says its own hello.
  if (login) { let up = false; for (let i = 0; i < (TEST ? 1 : 16) && !up; i++) { if (host.screenReader()) up = true; else await wait(TEST ? 5 : 500); if (my !== turn) return; } if (up) await wait(TEST ? 5 : 4000); if (my !== turn) return; }
  const m = mode();
  if (m === "reader") { const all = lines.map(l => l.text).join(" "); spoken.push(all); status(all); }
  else if (m === "voice") for (const l of lines) {
    spoken.push(l.text); if (ANDROID) { window.AppNative.speak(l.text, G.S.rate, l.gap); continue; }
    await voice(l.text); if (my !== turn) return; await wait(TEST ? 2 : l.gap); if (my !== turn) return;
  }
  if (my === turn) reading = false;
}
function tell(text) { const m = mode(); if (m === "off") return; spoken.push(text); if (m === "reader") { status(text); return; } hush(); if (ANDROID) window.AppNative.speak(text, G.S.rate, 0); else voice(text); }
const isReading = () => mode() !== "reader" && (ANDROID ? window.AppNative.speaking() : reading);

// ---- What the app asks for
function run(evs) {
  let r = null;
  for (const e of evs || []) {
    if (e.quiet) hush();
    if (e.start !== undefined) host.startSet(e.start).then(on => { G.pv++; run([]); if (on === e.start) { if (mode() === "voice") tell(CG.view(G).items[0].label + (on ? ", on" : ", off")); } else tell(ANDROID ? "The phone did not allow notifications, so this stays off." : "Sorry, that did not work."); });
    if (e.say) tell(e.say);
    if (e.checked && mode() === "voice") tell(e.checked);   // a screen reader says this by itself
    if (e.read) r = e;
    if (e.quit) { persist(); host.quit(); }
  }
  if (G.dirty) persist();
  document.body.classList.toggle("contrast", G.S.contrast); document.body.classList.toggle("big", G.S.large);
  if (G.pv !== shownPv) render(!!r);
  if (r) read(r.read, r.login);
}
function act(a, value) { touched = true; run(CG.act(G, a, value)); }

// ---- The page. When only the words on it changed, only those are changed, so a screen reader stays where it is.
let shownPv = 0, shownId = "", nodes = [], quiet = true, filling = false, lead = "", touched = false;
function el(tag, props, kids) { const e = document.createElement(tag); for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); } for (const c of kids || []) e.appendChild(c); return e; }
function fill(n, it) {
  filling = true;
  if (it.t === "text") n.textContent = it.text;
  else if (it.t === "card") { n.textContent = ""; n.appendChild(el("b", { text: it.head + ". " })); n.appendChild(el("span", { text: it.text + " " })); if (it.sub) n.appendChild(el("i", { text: it.sub })); }
  else if (it.t === "check") n.querySelector("input").checked = !!it.value;
  else if (it.t === "choose") n.querySelector("select").value = String(it.value);
  filling = false;
}
function make(it, i) {
  let n; const id = "i" + i, label = () => el("label", { for: id, text: it.label });
  if (it.t === "button") { n = el("button", { type: "button", text: it.label, cls: it.main ? "main" : "" }); if (it.key && it.key.length === 1) n.setAttribute("aria-keyshortcuts", it.key.toUpperCase()); n.addEventListener("click", () => act(CG.view(G).items[i].act)); }
  else if (it.t === "text" || it.t === "card") n = el("p", { tabindex: "0", cls: it.t });
  else if (it.t === "check") { const c = el("input", { type: "checkbox", id }); c.addEventListener("change", () => act(it.act, c.checked)); n = el("div", { cls: "check" }, [c, label()]); }
  else if (it.t === "choose") { const s = el("select", { id }, it.options.map(o => el("option", { value: String(o[0]), text: o[1] }))); s.addEventListener("change", () => act(it.act, s.value)); n = el("div", { cls: "entry" }, [label(), s]); }
  else { const e = el("input", { id, type: "text", autocomplete: "off", spellcheck: "false", maxlength: "40", enterkeyhint: it.submit ? "go" : "next" }); e.value = it.value; e.addEventListener("input", () => act(it.act, e.value)); if (it.submit) e.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.keyCode !== 229) { ev.preventDefault(); act(it.submit); } }); n = el("div", { cls: "entry" }, [label(), e]); }
  fill(n, it); return n;
}
const inside = n => n.matches("button,p") ? n : n.querySelector("input,select");
function render(silent) {
  const v = CG.view(G), m = $("main"); shownPv = G.pv; document.title = v.id === "home" ? CG.NAME : v.title + " - " + CG.NAME;
  if (shownId === v.id) { m.querySelector("h1").textContent = v.title; v.items.forEach((it, i) => fill(nodes[i], it)); return; }
  const from = shownId; shownId = v.id; m.textContent = ""; m.appendChild(el("h1", { text: v.title }));
  nodes = v.items.map(make); nodes.forEach(n => m.appendChild(n)); window.scrollTo(0, 0);
  // Back on the first page, you are on the button you left it with.
  const back = v.id === "home" && from ? v.items.findIndex(i => i.act === "page:" + from) : 0, was = quiet;
  if (silent) quiet = true; else if (from) lead = v.title + ". ";
  inside(nodes[Math.max(0, back)]).focus(); quiet = was; lead = "";
}
function what(t) {
  const i = nodes.findIndex(n => n.contains(t)); if (i < 0) return ""; const it = CG.view(G).items[i];
  return it.t === "card" ? CG.cardName(it) : it.t === "text" ? it.text : it.t === "check" ? it.label + ", " + (it.value ? "on" : "off") : it.t === "choose" ? it.label + ", " + (it.options.find(o => o[0] === it.value) || ["", ""])[1] : it.t === "entry" ? it.label + ", " + (it.value || "empty") : it.label;
}
document.addEventListener("focusin", ev => { if (quiet || filling || mode() !== "voice") return; const t = what(ev.target); if (t) tell(lead + t); });

// ---- Keys
document.addEventListener("keydown", ev => {
  if (!/^(Shift|Control|Alt|Meta)$/.test(ev.key)) touched = true;
  if (ev.ctrlKey || ev.altKey || ev.metaKey) return; const k = { Escape: "escape", F1: "f1" }[ev.key] || (ev.key.length === 1 ? ev.key.toLowerCase() : ""), t = document.activeElement;
  if (!k || (t && /^(INPUT|SELECT)$/.test(t.tagName) && t.type !== "checkbox" && !/^(escape|f1)$/.test(k))) return;
  const evs = CG.key(G, k, isReading()); if (evs) { ev.preventDefault(); run(evs); }
});
window.appBack = () => { if (G.page === "home" || CG.atDoor(G)) return false; run(CG.key(G, "escape", false)); return true; };
window.appPause = () => hush();

run([]); persist();
// The browser has no voice before you touch the page, so there it waits for you.
setTimeout(() => { quiet = false; if (host.platform !== "web" && !touched) run(CG.opening(G, LOGIN)); }, TEST ? 30 : 900);

// ---- A test, for the test build: goes through the pages with their own buttons and keys.
window.appSelfTest = async () => {
  const must = (ok, what) => { if (!ok) throw new Error(what); }, shot = async n => { await wait(150); if (host.shot) await host.shot(n); };
  const press = key => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })), label = () => document.activeElement.textContent;
  const node = a => inside(nodes[CG.view(G).items.findIndex(i => i.act === a)]);
  G.S.talk = "voice"; await wait(500); must(shownId === "signin" && document.activeElement.tagName === "INPUT" && spoken.some(t => /What is your name/.test(t)), "asks for a name: " + shownId + JSON.stringify(spoken)); await shot("w0-signin");
  const type = t => { const b = nodes[0].querySelector("input"); b.value = t; b.dispatchEvent(new Event("input")); b.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); }; type(" Ann "); await wait(200); must(shownId === "home" && /, Ann\. /.test(CG.hello(G)), "signed in"); must(label() === "Read it all", "focus: " + label()); press("r"); await wait(300); must(/^Good (morning|afternoon|evening), Ann\. It's /.test(spoken[spoken.length - 7]), "reads: " + JSON.stringify(spoken)); await shot("w1-home");
  let n = spoken.length; const one = JSON.stringify(G.store.set); press("n"); await wait(300); must(one !== JSON.stringify(G.store.set) && spoken.length === n + 6, "new ones"); must(document.querySelectorAll(".card")[4].textContent.includes(G.store.set.joke[1]), "the new joke is shown");
  for (let i = 1; i <= 5; i++) { n = spoken.length; press(String(i)); await wait(60); must(spoken.length === n + (i === 5 ? 2 : 1), "key " + i); }
  press("r"); must(isReading(), "reading"); press("Escape"); must(!isReading(), "Escape stops it");
  nodes[4].focus(); must(/^Bible verse of the day\. .+ verse/.test(spoken[spoken.length - 1]), "verse: " + spoken[spoken.length - 1]);
  press("s"); must(shownId === "settings", "settings"); await shot("w2-settings"); must(/^Settings\. Start when I log in, (on|off)$/.test(spoken[spoken.length - 1]), "settings are said: " + spoken[spoken.length - 1]);
  const s = node("start"), was = s.checked; s.click(); await wait(400); must(host.starts() === !was && s.checked === !was, "start at log-in changes: " + was + " " + host.starts()); s.click(); await wait(400); must(host.starts() === was, "and back");
  const box = node("set:hear_joke"); must(box.checked, "the joke is chosen at first"); box.click(); must(!G.S.hear_joke && !box.checked && spoken[spoken.length - 1] === "Hear the joke, off", "a box is said: " + spoken[spoken.length - 1]); const many = node("set:count"), pick = v => { many.value = v; many.dispatchEvent(new Event("change")); }; must(many.value === "1", "one a day at first"); pick("all"); must(CG.opening(G, true)[0].read.length === 5, "the start leaves the joke out"); pick("2"); must(CG.opening(G, true)[0].read.length === 3, "two a day");
  const e = node("set:name"); e.focus(); e.value = "Josh"; e.dispatchEvent(new Event("input")); must(/, Josh\. /.test(CG.hello(G)), "name"); press("n"); must(shownId === "settings", "letters go into the box");
  node("set:contrast").click(); node("set:large").click(); await shot("w3-contrast"); press("Escape"); must(shownId === "home" && label() === "Settings", "back: " + label()); press("F1"); must(shownId === "help" && /Carol and Josh/.test($("main").textContent), "help"); await shot("w4-help"); press("Escape");
  press("w"); must(shownId === "who" && label() === "Josh", "who is here: " + label()); press("n"); must(shownId === "signin", "somebody new"); type("Carol"); await wait(200); must(/, Carol\. /.test(CG.hello(G)) && G.S.hear_joke && G.S.large, "Carol is in"); press("w"); await shot("w5-who"); press("2"); await wait(200); must(/, Josh\. /.test(CG.hello(G)) && !G.S.hear_joke, "Josh is back");
  G.S.talk = "auto"; const real = mode(); G.S.talk = "voice"; must(JSON.parse(localStorage.getItem(KEY)).S.name === "Josh", "saved");
  return "OK " + spoken.length + " lines spoken, log-in start " + LOGIN + ", starts at log-in " + host.starts() + ", auto means " + real;
};
