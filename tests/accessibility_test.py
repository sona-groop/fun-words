# SPDX-License-Identifier: AGPL-3.0-or-later
# Fun Words. Copyright (C) 2026 Carol and Josh (jhdrummer3).
# The listener of accessibility-test.sh. Run it only through that script: it makes the private folders first.
import os, subprocess, sys, time
T, D = os.environ["TEST_DIR"], os.environ["DISPLAY"]
assert D != ":0" and os.environ["XDG_RUNTIME_DIR"].startswith(T) and os.environ["HOME"].startswith(T)
launcher = subprocess.Popen([os.environ["AT_SPI_LAUNCHER"], "--launch-immediately"], stderr=subprocess.DEVNULL); time.sleep(1)
where = subprocess.run(["gdbus", "call", "--session", "--dest", "org.a11y.Bus", "--object-path", "/org/a11y/bus", "--method", "org.a11y.Bus.GetAddress"], capture_output=True, text=True).stdout
print("accessibility bus:", where.strip()); assert T in where, "this is not a private accessibility bus"
import gi
gi.require_version("Atspi", "2.0")
from gi.repository import Atspi, GLib
Atspi.init(); heard = []; twice = []; bad = []; n = 0
def words(o):
    r = o.get_role_name(); s = o.get_state_set(); t = o.get_name() or ""
    if r == "check box": t += ", " + ("checked" if s.contains(Atspi.StateType.CHECKED) else "not checked")
    # GTK gives the focus to a nameless button inside a list. Linda and Orca then read the list above it, and what is chosen in it.
    if r == "toggle button" and not t:
        p = o.get_parent()
        while p and p.get_role_name() not in ("combo box", "frame"): p = p.get_parent()
        if p and p.get_role_name() == "combo box": return chosen(p)
    return (r, t)
def chosen(p):
    q = Atspi.Accessible.get_selection_iface(p); c = q.get_selected_child(0) if q and q.get_n_selected_children() else None
    return ("combo box", (p.get_name() or "") + ", " + ((c.get_name() if c else "") or ""))
def on(e):
    try:
        if e.type.startswith("object:state-changed:focused") and e.detail1: heard.append(words(e.source))
    except GLib.Error: pass
lis = Atspi.EventListener.new(on); lis.register("object:state-changed:focused")
app = subprocess.Popen(["gjs", "linux/main.js"], stdout=open(T + "/said", "w"), stderr=open(T + "/log", "w"))
loop = GLib.MainContext.default()
def settle(s=0.35):
    end = time.time() + s
    while time.time() < end:
        while loop.pending(): loop.iteration(False)
        time.sleep(0.01)
def x(*a): return subprocess.run(["xdotool", *a], capture_output=True, text=True).stdout.strip()
win = ""
for _ in range(60):
    settle(0.2); win = x("search", "--onlyvisible", "--name", "Fun Words").split("\n")[0]
    if win: break
assert win, "no window: " + open(T + "/log").read()[-500:]
x("windowfocus", win); settle(1.5)
def press(k, s=0.35):   # a busy computer gets up to 4 seconds more to answer
    heard.clear(); x("key", k); settle(s); end = time.time() + 4
    while not heard and k != "Escape" and time.time() < end: settle(0.1)
    if heard: settle(0.05)
    return heard[-1] if heard else None
def must(ok, what):
    global n; n += 1
    if not ok: bad.append(what); print("NOT OK " + what)
def frame():
    d = Atspi.get_desktop(0)
    for i in range(d.get_child_count()):
        a = d.get_child_at_index(i)
        if a and a.get_child_count(): return a.get_child_at_index(0)
def walk(o, out):
    if not o: return out
    s = o.get_state_set()
    if not s.contains(Atspi.StateType.SHOWING) and o.get_role_name() not in ("frame",): pass
    out.append((o.get_role_name(), chosen(o)[1] if o.get_role_name() == "combo box" else o.get_name() or "", s.contains(Atspi.StateType.FOCUSABLE), s.contains(Atspi.StateType.VISIBLE), s.contains(Atspi.StateType.FOCUSED)))
    if o.get_role_name() != "combo box":
        for i in range(o.get_child_count()): walk(o.get_child_at_index(i), out)
    return out
# Every page: a title, a place to be, and a name on everything that can have the focus; Tab reaches all of it
def look(title, back=None):
    f = frame(); name = f.get_name(); tree = walk(f, []); can = [t for t in tree if t[2] and t[3] and t[0] not in ("frame", "panel", "scroll pane", "viewport")]
    first = [t for t in tree if t[4]]; print("  %-46s first: %s, %d places" % (name, first[:1], len(can))); must(title in name, "should be " + title + ", not " + name); must(len(first) > 0 and first[0][1], name + " has no first place")
    for r, t, _a, _b, _c in can: must(t.strip() != "", "%s: a %s has no name" % (name, r))
    seen = [t[1] for t in first]
    for _ in range(len(can) + 2):
        q = press("Tab", 0.05); twice.append(len(heard))
        if q: seen.append(q[1]); must(q[1].strip() != "", name + ": Tab comes to a nameless " + q[0]); must(q[0] != "combo box" or (", " in q[1] and not q[1].endswith(", ")), name + ": a list does not say what is chosen: " + q[1])
    missing = {t[1] for t in can if t[0] in ("push button", "button")} - set(seen); must(not missing, name + ": Tab does not reach " + ", ".join(sorted(missing)))
def go(k, title, s=0.4): h = press(k, s); must(h is not None and h[1], k + " says no first place"); look(title)
def back(title): press("Escape", 0.4); must(title in frame().get_name(), "Escape goes back to " + title + ", not " + frame().get_name())
look("Sign in")
for _ in range(8):
    q = press("Tab", 0.05)
    if q and q[1] == "Your name": break
x("type", "Ann"); settle(0.3); press("Return", 0.8); look("Fun Words"); print("  one Tab each:", sorted(set(twice)))
tree = walk(frame(), []); cards = [t[1] for t in tree if t[0] == "label" and t[2]]
for head in ("Greeting. ", "Funny saying. ", "Quote. ", "Bible verse of the day. ", "Joke. "): must(any(c.startswith(head) for c in cards), "a screen reader can read the card " + head + str(cards))
go("s", "Settings")
for _ in range(20):
    q = press("Tab", 0.05)
    if q and q[1].startswith("Speed of"): break
print("  a list:", q); heard.clear(); x("key", "space"); settle(0.5); x("key", "Down"); settle(0.3); x("key", "Return"); settle(0.5)
must(any("A little faster" in t[1] for t in walk(frame(), []) if t[0] == "combo box"), "choosing in a list works and is named"); must("SAY A little faster" in open(T + "/said").read(), "the app's voice says the entries of an open list")
back("Fun Words"); go("w", "Who is here"); back("Fun Words"); go("F1", "Help"); back("Fun Words")
log = open(T + "/log").read(); must("JS ERROR" not in log and "CRITICAL" not in log, "errors in the log: " + log[-600:])
app.terminate(); launcher.terminate()
print("ACCESSIBILITY %s: %d checks, %d faults" % ("OK" if not bad else "NOT OK", n, len(bad))); sys.exit(1 if bad else 0)
