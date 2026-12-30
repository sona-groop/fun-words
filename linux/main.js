// SPDX-License-Identifier: AGPL-3.0-or-later
// Fun Words for Linux: GTK 3, run with GJS. Copyright (C) 2026 Carol and Josh (jhdrummer3).
// What the app does (grin.js) is shared with Windows, Android and the web, in ../www. This file shows the pages,
// speaks, and makes the app start when you log in (a file in ~/.config/autostart).
//   --login           started by the log-in: always new lines, and it waits for the screen reader before it speaks
//   --set-start on    starts at log-in from now on (off: no longer; first: only if you never chose), without a window
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
const { Gtk, Gdk, GLib, Gio, Atk } = imports.gi;
const System = imports.system;

const APP_ID = "org.sona.FunWords", CMD = "fun-words";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.build_filenamev([HERE, "..", "www"]);
const SILENT = !!GLib.getenv("BP_SILENT");   // tests: no speech
const LOGIN = ARGV.includes("--login");
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const { CG } = (0, eval)(["lines.js", "more.js", "grin.js"].map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") + "\n;({ CG })");

// ---- Files
const exists = p => GLib.file_test(p, GLib.FileTest.EXISTS);
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), CMD]), SAVE = GLib.build_filenamev([CONFIG_DIR, "save.json"]);
function put(path, text) { GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700); GLib.file_set_contents(path + ".new", text); GLib.rename(path + ".new", path); }
function loadSave() { try { return JSON.parse(readText(SAVE)); } catch (e) { return null; } }
function writeSave(v) { try { put(SAVE, JSON.stringify(v)); } catch (e) { logError(e, "not saved"); } }

// ---- Starting at log-in
const START = GLib.build_filenamev([GLib.get_user_config_dir(), "autostart", APP_ID + ".desktop"]), CHOSEN = GLib.build_filenamev([CONFIG_DIR, "start-was-set"]);
// The program to start: one that is still there after an update, so never a path inside /nix/store.
function launcher() {
  const home = GLib.get_home_dir(), nix = GLib.build_filenamev([home, ".nix-profile", "bin", CMD]), own = GLib.build_filenamev([home, ".local", "bin", CMD]);
  const here = GLib.canonicalize_filename(GLib.build_filenamev([HERE, "..", CMD]), null), list = HERE.startsWith("/nix/store/") ? [nix, "/run/current-system/sw/bin/" + CMD, own] : [here, own, nix];
  return list.find(p => GLib.file_test(p, GLib.FileTest.IS_EXECUTABLE)) || GLib.find_program_in_path(CMD);
}
// Your desktop's own list of startup programs can switch it off too, with one of these lines.
function starts() { try { return !/^(Hidden=true|X-(MATE|GNOME)-Autostart-enabled=false)\s*$/mi.test(readText(START)); } catch (e) { return false; } }
function setStart(on) {
  try {
    put(CHOSEN, "yes\n");
    if (!on) { if (exists(START)) GLib.unlink(START); return true; }
    const cmd = launcher(); if (!cmd) return false;
    const quoted = '"' + cmd.replace(/([\\"`$])/g, "\\$1").replace(/\\/g, "\\\\").replace(/%/g, "%%") + '"';
    put(START, ["# Copyright (C) 2026 Carol and Josh (jhdrummer3). AGPL-3.0-or-later", "[Desktop Entry]", "Type=Application", "Name=Fun Words", "Comment=Says hello when you log in, with a joke and a Bible verse", "Exec=" + quoted + " --login", "TryExec=" + cmd, "Icon=" + APP_ID, "Terminal=false", ""].join("\n"));
    return true;
  } catch (e) { logError(e, "start at log-in"); return false; }
}
// The first time, it is switched on: that is what this app is for. After that, your choice is never changed.
function firstStart() { if (!exists(CHOSEN)) setStart(true); else if (starts()) setStart(true); }

function screenReaderRunning() { try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); return parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { return false; } }

// ---- Speaking: through your screen reader, or with the computer's own voice
class Speaker {
  constructor() {
    this.pipe = null; this.proc = null; this.waiting = {}; this.next = 1;
    if (SILENT) return;
    try {
      this.proc = Gio.Subprocess.new(["python3", GLib.build_filenamev([HERE, "speak_helper.py"])], Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE);
      this.pipe = this.proc.get_stdin_pipe(); this.out = new Gio.DataInputStream({ base_stream: this.proc.get_stdout_pipe() }); this.listen();
    } catch (e) { this.proc = null; }
  }
  listen() {
    this.out.read_line_async(GLib.PRIORITY_DEFAULT, null, (s, r) => {
      let line = null; try { [line] = s.read_line_finish_utf8(r); } catch (e) { line = null; }
      if (line === null) { this.pipe = null; for (const k in this.waiting) this.waiting[k](); this.waiting = {}; if (this.ready) this.ready("voice"); return; }
      const m = /^DONE (\d+)$/.exec(line), w = /^READY (\w+)$/.exec(line); if (m && this.waiting[m[1]]) { const f = this.waiting[m[1]]; delete this.waiting[m[1]]; f(); } if (w && this.ready) { this.ready(w[1]); this.ready = null; }
      this.listen();
    });
  }
  send(line) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(line + "\n"), null); } catch (e) { this.pipe = null; } }
  // how: "READER", your screen reader says it (the helper's own voice if it does not answer), or "READ", the computer's voice.
  say(how, text, rate) {
    return new Promise(res => {
      if (!this.pipe) { GLib.timeout_add(GLib.PRIORITY_DEFAULT, SILENT ? 10 : 400, () => { res(); return false; }); return; }
      const id = String(this.next++); this.waiting[id] = res; this.send(how + " " + id + " " + Math.round(175 * rate) + " " + text.replace(/\s+/g, " "));
    });
  }
  wait() { return new Promise(res => { if (!this.pipe) { res("voice"); return; } this.ready = res; this.send("WAIT"); }); }
  stop() { this.send("STOP"); }
  close() { this.stop(); if (this.proc) this.proc.force_exit(); }
}

// ---- The window
const KEYS = { Escape: "escape", F1: "f1" };
for (let i = 1; i <= 5; i++) KEYS["KP_" + i] = String(i);
class Win {
  constructor(app) {
    firstStart(); this.reader = !SILENT && screenReaderRunning();
    this.G = CG.newApp(loadSave(), { name: "linux", canQuit: true, canStart: true, fresh: LOGIN, starts });
    this.speaker = new Speaker(); this.nodes = []; this.shownPv = 0; this.shape = ""; this.spoken = []; this.turn = 0; this.reading = false; this.quiet = true;
    this.win = new Gtk.ApplicationWindow({ application: app, title: CG.NAME, default_width: 860, default_height: 820, icon_name: APP_ID });
    this.css = new Gtk.CssProvider(); Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    this.scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER, vexpand: true }); this.win.add(this.scroll);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev)); this.win.connect("set-focus", (_w, w) => this.onFocus(w)); this.win.connect("delete-event", () => { this.quit(); return false; });
    this.run([]); this.win.show_all(); this.front(); writeSave(this.G.store);
    // The window's own hello from the screen reader comes first, then ours.
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, SILENT ? 50 : 900, () => { this.quiet = false; if (!this.closed && !this.touched) this.run(CG.opening(this.G, LOGIN)); return false; });
  }
  // A window that opens by itself gets the keyboard only with the X server's own time (Sona's LESSONS.md).
  front() { try { imports.gi.versions.GdkX11 = "3.0"; const X = imports.gi.GdkX11; this.win.present_with_time(X.x11_get_server_time(this.win.get_window())); } catch (e) { this.win.present(); } }
  mode() { const t = this.G.S.talk; if (t !== "auto") return t; if (!this.reader && !SILENT) this.reader = screenReaderRunning(); return this.reader ? "reader" : "voice"; }
  note(text) { this.spoken.push(text); if (GLib.getenv("BP_SAY")) print("SAY " + text); }
  hush() { this.turn++; this.reading = false; this.speaker.stop(); }
  async read(lines, login) {
    this.hush(); const my = this.turn; this.reading = true;
    if (login && this.G.S.talk !== "off") { const who = await this.speaker.wait(); if (my !== this.turn) return; if (this.G.S.talk === "auto") this.reader = who === "reader"; }
    const m = login && this.G.S.talk === "auto" ? (this.reader ? "reader" : "voice") : this.mode();
    // The screen reader gets it all at once, so that its own key for silence stops all of it.
    if (m === "reader") { const all = lines.map(l => l.text).join(" "); this.note(all); await this.speaker.say("READER", all, this.G.S.rate); }
    else if (m === "voice") for (const l of lines) {
      this.note(l.text); await this.speaker.say("READ", l.text, this.G.S.rate); if (my !== this.turn) return;
      await new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, SILENT ? 5 : l.gap, () => { r(); return false; })); if (my !== this.turn) return;
    }
    if (my === this.turn) this.reading = false;
  }
  tell(text) { if (this.mode() === "voice") { this.hush(); this.note(text); this.speaker.say("READ", text, this.G.S.rate); } else if (this.mode() === "reader") { this.note(text); this.speaker.say("READER", text, this.G.S.rate); } }
  name(w, name, desc) { const a = w.get_accessible(); if (a) { Atk.Object.prototype.set_name.call(a, name); if (desc) Atk.Object.prototype.set_description.call(a, desc); } return w; }
  applyStyle() {
    const S = this.G.S, size = S.large ? 26 : 18;
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } button { padding: 8px; } .card { padding: 12px; } ` + (S.contrast
      ? "window, viewport, box, label { background: #000; color: #fff; } button, combobox button, entry { background: #000; color: #ffde00; border: 3px solid #ffde00; } button label, button box { background: transparent; color: inherit; } button:focus { background: #ffde00; color: #000; } .card { border: 3px solid #fff; } .card:focus { border: 5px solid #00e5ff; } check:focus, checkbutton:focus { outline: 4px solid #00e5ff; } label selection { background: #ffde00; color: #000; }"
      : "window, viewport { background: #fff8e8; color: #2b1d0e; } button { background: #fff; color: #2b1d0e; border: 2px solid #9a4a00; border-radius: 10px; } button:focus { background: #ffe7b8; outline: 4px solid #0b4f8a; } .main { background: #9a4a00; } .main label { color: #fff; } .main:focus label { color: #2b1d0e; } .card { background: #fff; border: 2px solid #e2b36b; border-radius: 10px; } .card:focus { border: 4px solid #0b4f8a; } label selection { background: #0b4f8a; color: #fff; }"));
  }
  run(evs) {
    const G = this.G; let read = null;
    for (const e of evs || []) {
      if (e.quiet) this.hush();
      if (e.start !== undefined && !setStart(e.start)) this.tell("Sorry, that did not work. Install Fun Words first, then try again.");
      if (e.say) this.tell(e.say);
      if ((e.checked || e.start !== undefined) && this.mode() === "voice") this.tell(e.checked || "Start when I log in, " + (starts() ? "on" : "off"));   // a screen reader says this by itself
      if (e.read) read = e;
      if (e.quit) { GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this.quit(); return false; }); }
    }
    if (G.dirty) { G.dirty = false; writeSave(G.store); }
    const style = G.S.large + "," + G.S.contrast; if (this.styled !== style) { this.styled = style; this.applyStyle(); }
    if (G.pv !== this.shownPv) this.render(!!read);
    if (read) this.read(read.read, read.login).catch(e => logError(e, "reading"));
  }
  act(a, value) { this.touched = true; this.run(CG.act(this.G, a, value)); }
  // ---- The page
  make(it, i) {
    const n = { t: it.t, id: it.id, w: null, f: null };
    if (it.t === "button") { const b = new Gtk.Button({ label: it.label }); this.name(b, it.label, it.key && it.key.length === 1 ? "Key " + it.key.toUpperCase() : null); if (it.main) b.get_style_context().add_class("main"); b.connect("clicked", () => this.act(CG.view(this.G).items[i].act)); n.w = n.f = b; }
    else if (it.t === "text" || it.t === "card") { n.w = n.f = new Gtk.Label({ wrap: true, xalign: 0, selectable: true, can_focus: true }); if (it.t === "card") n.w.get_style_context().add_class("card"); }
    else if (it.t === "check") { const c = new Gtk.CheckButton({ label: it.label, active: !!it.value }); this.name(c, it.label); c.connect("toggled", () => { if (!this.filling) this.act(it.act, c.get_active()); }); n.w = n.f = c; }
    else {
      const row = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 4 }), f = it.t === "entry" ? new Gtk.Entry({ max_length: 40, text: it.value }) : new Gtk.ComboBoxText(), l = new Gtk.Label({ label: it.label, xalign: 0 });
      l.set_mnemonic_widget(f); this.name(f, it.label); row.add(l); row.add(f); n.w = row; n.f = f;
      if (it.t === "entry") { f.connect("changed", () => this.act(it.act, f.get_text())); if (it.submit) f.connect("activate", () => this.act(it.submit)); } else { for (const [id, text] of it.options) f.append(String(id), text); f.set_active_id(String(it.value)); f.connect("changed", () => { if (!this.filling) this.act(it.act, f.get_active_id()); }); }
      // Ask for the list's accessible parts now, so a screen reader hears its first entry (Sona's LESSONS.md).
      if (it.t === "choose") try { const pa = f.get_popup_accessible(), menu = pa && pa.get_widget ? pa.get_widget() : null; if (menu) { menu.get_accessible(); menu.get_children().forEach((c, k) => { c.get_accessible(); c.connect("select", () => { if (menu.get_mapped() && !this.filling && it.options[k] && this.mode() === "voice") this.tell(it.options[k][1]); }); }); } } catch (e) { /* older GTK */ }
    }
    this.fill(n, it); return n;
  }
  fill(n, it) {
    this.filling = true;
    if (it.t === "text") { n.w.set_text(it.text); this.name(n.w, it.text); }
    else if (it.t === "card") { const x = t => GLib.markup_escape_text(t, -1); n.w.set_markup("<b>" + x(it.head) + "</b>\n" + x(it.text) + (it.sub ? "\n<i>" + x(it.sub) + "</i>" : "")); this.name(n.w, CG.cardName(it)); }
    else if (it.t === "check") n.w.set_active(!!it.value);
    else if (it.t === "choose") n.f.set_active_id(String(it.value));
    this.filling = false;
  }
  render(silent) {
    const G = this.G, v = CG.view(G); this.shownPv = G.pv; this.win.set_title(v.id === "home" ? CG.NAME : v.title + " - " + CG.NAME);
    if (this.shownId === v.id) { this.title.set_text(v.title); v.items.forEach((it, i) => this.fill(this.nodes[i], it)); return; }
    const from = this.shownId; this.shownId = v.id; const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 10, margin: 18 });
    this.title = new Gtk.Label({ label: v.title, wrap: true, xalign: 0 }); this.title.get_style_context().add_class("title"); box.add(this.title);
    this.nodes = v.items.map((it, i) => this.make(it, i)); this.nodes.forEach(n => box.add(n.w));
    const old = this.scroll.get_child(); if (old) old.destroy(); this.scroll.add(box); this.scroll.show_all(); this.scroll.get_vadjustment().set_value(0);
    // Back on the first page, you are on the button you left it with.
    const back = v.id === "home" && from ? v.items.findIndex(i => i.act === "page:" + from) : 0, was = this.quiet;
    if (silent) this.quiet = true; else if (from && this.mode() === "voice") this.lead = v.title + ". ";
    this.nodes[Math.max(0, back)].f.grab_focus(); this.quiet = was; this.lead = "";
  }
  what(w) {
    const n = this.nodes.find(x => x.f === w || w.is_ancestor(x.w)); if (!n) return ""; const it = CG.view(this.G).items[this.nodes.indexOf(n)];
    return it.t === "card" ? CG.cardName(it) : it.t === "text" ? it.text : it.t === "check" ? it.label + ", " + (it.value ? "on" : "off") : it.t === "choose" ? it.label + ", " + (it.options.find(o => o[0] === it.value) || ["", ""])[1] : it.t === "entry" ? it.label + ", " + (it.value || "empty") : it.label;
  }
  onFocus(w) { if (!w || this.quiet || this.closed) return; const lead = this.lead || "", text = this.what(w); if (text && this.mode() === "voice") this.tell(lead + text); }
  onKey(ev) {
    const [, val] = ev.get_keyval(), [, st] = ev.get_state(), name = Gdk.keyval_name(val) || ""; this.touched = true;
    if (st & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK | Gdk.ModifierType.SUPER_MASK)) return false;
    return this.press(KEYS[name] || (name.length === 1 ? name.toLowerCase() : ""));
  }
  press(k) {
    if (!k) return false; if (this.win.get_focus() instanceof Gtk.Entry && !/^(escape|f1)$/.test(k)) return false;
    // While your screen reader reads, its own keys stop it, so Escape goes back at once.
    const evs = CG.key(this.G, k, this.reading && this.mode() !== "reader"); if (!evs) return false; this.run(evs); return true;
  }
  quit() { if (this.closed) return; this.closed = true; this.turn++; this.speaker.close(); writeSave(this.G.store); this.win.destroy(); }
}

// A check for tests: goes through the window with its own buttons and keys.
async function selfTest(w) {
  const G = w.G, must = (ok, what) => { if (!ok) throw new Error(what); }, pause = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { r(); return false; }));
  const shots = GLib.getenv("BP_SHOTS"), shot = async name => { if (!shots) return; await pause(250); const gw = w.win.get_window(), pb = Gdk.pixbuf_get_from_window(gw, 0, 0, gw.get_width(), gw.get_height()); if (pb) pb.savev(GLib.build_filenamev([shots, name + ".png"]), "png", [], []); };
  const label = () => { const f = w.win.get_focus(); return f ? Atk.Object.prototype.get_name.call(f.get_accessible()) || "" : "nothing"; }, node = act => w.nodes[CG.view(G).items.findIndex(i => i.act === act)].f;
  // The first time: it asks for a name.
  await pause(400); must(w.shownId === "signin" && /What is your name/.test(w.spoken[1]) && label() === "Your name", "asks for a name: " + w.spoken.join(" ") + label()); await shot("l0-signin"); w.nodes[0].f.set_text("  Ann "); w.nodes[0].f.activate(); must(w.shownId === "home" && label() === "Read it all", "signed in: " + w.shownId + " " + label()); w.spoken.splice(0, 2);
  await pause(400); must(/^Good (morning|afternoon|evening), Ann\. It's /.test(w.spoken[0]), "says hello: " + w.spoken[0]); { const n = w.spoken.length; must(n === 2 || (n === 3 && /^Joke/.test(w.spoken[1])), "one of them at the start: " + w.spoken.join(" ")); w.press("r"); await pause(300); must(w.spoken.length === n + 7, "R reads it all"); } must(!w.reading, "is done"); must(label() === "Read it all", "focus: " + label()); await shot("l1-home");
  const one = JSON.stringify(G.store.set), n0 = w.spoken.length; w.press("n"); await pause(300); must(JSON.stringify(G.store.set) !== one, "new ones"); must(w.spoken.length === n0 + 6, "reads the new ones: " + w.spoken.length);
  for (let i = 1; i <= 5; i++) { const n = w.spoken.length; w.press(String(i)); await pause(80); must(w.spoken.length === n + (i === 5 ? 2 : 1), "key " + i); }
  w.press("r"); must(w.reading, "reading"); w.press("escape"); must(!w.reading && !w.closed, "Escape stops the reading");
  w.nodes[4].f.grab_focus(); must(/^Bible verse of the day\. .+ verse/.test(label()) && w.spoken[w.spoken.length - 1] === label(), "verse card: " + label());
  w.press("s"); must(w.shownId === "settings" && /^Settings\. Start when I log in, (on|off)$/.test(w.spoken[w.spoken.length - 1]), "settings: " + w.spoken[w.spoken.length - 1]); await shot("l2-settings");
  const start = node("start"); if (starts()) { must(/ --login$/m.test(readText(START)), "the start file"); start.set_active(false); must(!starts() && !exists(START), "start off"); start.set_active(true); must(starts(), "start on"); must(start.get_active(), "box checked"); } else print("SELFTEST note: not installed, so the start at log-in was not checked");
  const box = node("set:hear_joke"); must(box.get_active(), "the joke is chosen at first"); box.set_active(false); must(!G.S.hear_joke && w.spoken[w.spoken.length - 1] === "Hear the joke, off", "a box is said: " + w.spoken[w.spoken.length - 1]); node("set:count").set_active_id("all"); must(CG.opening(G, true)[0].read.length === 5, "the start leaves the joke out"); node("set:count").set_active_id("2"); must(CG.opening(G, true)[0].read.length === 3, "two a day");
  node("set:name").set_text("Josh"); must(/^Good \w+, Josh\. /.test(CG.hello(G)), "name"); w.press("n"); must(w.shownId === "settings", "N does nothing here");
  node("set:rate").set_active_id("1.5"); must(G.S.rate === 1.5, "speed"); node("set:contrast").set_active(true); node("set:large").set_active(true); await shot("l3-contrast"); w.press("escape"); must(w.shownId === "home" && label() === "Settings", "back on Settings: " + label()); await shot("l4-contrast-home");
  w.press("f1"); must(w.shownId === "help", "help"); await shot("l5-help"); must(w.nodes.some(n => n.w.get_text && /Carol and Josh/.test(n.w.get_text())), "copyright"); w.press("escape"); must(JSON.parse(readText(SAVE)).S.name === "Josh", "saved");
  // A second person has other choices, and the first one gets the old ones back.
  w.press("w"); must(w.shownId === "who" && label() === "Josh", "who is here: " + label()); await shot("l6-who"); w.press("n"); must(w.shownId === "signin", "somebody new"); w.nodes[0].f.set_text("Carol"); w.nodes[0].f.activate(); await pause(300); must(/^Good \w+, Carol\./.test(CG.hello(G)) && G.S.hear_joke && G.S.large, "Carol is in"); w.press("w"); w.press("2"); await pause(300); must(/, Josh\./.test(CG.hello(G)) && !G.S.hear_joke, "Josh is back"); must(JSON.parse(readText(SAVE)).others[0].S.name === "Carol", "both are saved");
  print("SELFTEST OK " + w.spoken.length + " lines spoken, starts at log-in: " + starts()); w.quit();
}

const at = ARGV.indexOf("--set-start");
if (at >= 0) {
  const v = ARGV[at + 1]; if (!["on", "off", "first"].includes(v)) { printerr("Use: fun-words --set-start on, off or first"); System.exit(2); }
  let ok = true; if (v === "first") firstStart(); else ok = setStart(v === "on"); print("Fun Words " + (starts() ? "starts when you log in." : "does not start when you log in.")); System.exit(ok ? 0 : 1);
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main && !main.closed) { main.front(); return; } main = new Win(app);
  if (GLib.getenv("BP_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => { selfTest(main).catch(e => { print("SELFTEST FAILED " + e + "\n" + e.stack); main.quit(); }); return false; });
});
app.run([System.programInvocationName]);
