// SPDX-License-Identifier: AGPL-3.0-or-later
// Rise and Grin: what the app does, the same on Linux, Windows, Android and the web. It deals out a greeting, a
// funny saying, a quote, a Bible verse and a joke, and says what is on each page. The files main.js (Linux) and
// app.js (the rest) show the pages and speak. Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const CG = (() => {
  const NAME = "Rise and Grin", VERSION = "1.0.0";
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const KINDS = [["greeting", "Greeting"], ["saying", "Funny saying"], ["quote", "Quote"], ["verse", "Bible verse of the day"], ["joke", "Joke"]];
  // New ones are told first. When all of those were told, the second list has its turn.
  const LISTS = { saying: [SAYINGS], quote: [QUOTES, MORE_QUOTES], verse: [VERSES, MORE_VERSES], joke: [JOKES, MORE_JOKES] };
  const first = x => Array.isArray(x) ? x[0] : x;
  // Every line is remembered by its words, so an update of the app never brings an old one back.
  function mark(x) { let h = 2166136261; for (const c of first(x)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  const partOf = d => { const h = d.getHours(); return h >= 4 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : "evening"; };
  const dayOf = d => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();

  const SETTINGS = { name: "", login: "all", talk: "auto", rate: 1, large: false, contrast: false };
  const OPTIONS = { login: ["all", "hello", "off"], talk: ["auto", "voice", "off"], rate: [0.7, 0.85, 1, 1.2, 1.5, 1.8, 2.2] };
  function clean(s) {
    const o = s && typeof s === "object" ? s : {}, S = Object.assign({}, SETTINGS), r = o.S || {};
    for (const k of ["large", "contrast"]) S[k] = r[k] === true;
    for (const k in OPTIONS) if (OPTIONS[k].includes(r[k])) S[k] = r[k];
    if (typeof r.name === "string") S.name = r.name.slice(0, 40);
    const told = {}; for (const [k] of KINDS) told[k] = Array.isArray(o.told && o.told[k]) ? o.told[k].filter(x => typeof x === "string") : [];
    const set = o.set && KINDS.every(([k]) => o.set[k] && first(o.set[k])) ? o.set : null;
    return { S, told, set, day: typeof o.day === "string" ? o.day : "", part: String(o.part || "") };
  }
  // plat: name, canStart (it can start by itself), starts() says if that is on, startLabel, canQuit, fresh (new lines at every start).
  // now and random are there for the tests.
  function newApp(stored, plat) {
    const store = clean(stored), G = { store, S: store.S, plat, page: "home", pv: 1, dirty: false, now: plat.now || (() => new Date()), random: plat.random || Math.random };
    if (plat.fresh || !store.set || store.day !== dayOf(G.now()) || store.part !== partOf(G.now())) deal(G);
    return G;
  }
  // One that was not told yet. When every one was told, it starts again, and the newest quarter waits until later.
  function pick(G, kind, lists) {
    const all = [].concat(...lists), have = new Set(all.map(mark)); let told = new Set(G.store.told[kind]);
    let left = []; for (const l of lists) { left = l.filter(x => !told.has(mark(x))); if (left.length) break; }
    if (!left.length) {
      const mine = G.store.told[kind].filter(m => have.has(m)), keep = mine.slice(-Math.floor(all.length / 4)), drop = new Set(mine.filter(m => !keep.includes(m)));
      G.store.told[kind] = G.store.told[kind].filter(m => !drop.has(m)); told = new Set(G.store.told[kind]); left = all.filter(x => !told.has(mark(x)));
    }
    const x = left[Math.min(left.length - 1, Math.floor(G.random() * left.length))]; G.store.told[kind].push(mark(x)); return x;
  }
  function deal(G) {
    const d = G.now(), part = partOf(d), special = SPECIAL[(d.getMonth() + 1) + "-" + d.getDate()], set = {};
    set.greeting = special && G.store.day !== dayOf(d) ? special : pick(G, "greeting", [GREETINGS[part].concat(GREETINGS.any)]);
    for (const k in LISTS) set[k] = pick(G, k, LISTS[k]);
    G.store.set = set; G.store.day = dayOf(d); G.store.part = part; G.dirty = true;
  }
  const hello = G => { const d = G.now(), n = G.S.name.trim(); return "Good " + partOf(d) + (n ? ", " + n : "") + ". It's " + DAYS[d.getDay()] + ", " + MONTHS[d.getMonth()] + " " + d.getDate() + "."; };
  // "1 John 4:7-8" is said as "First John, chapter 4, verses 7 to 8".
  function sayRef(ref) {
    const m = /^(?:([123]) )?(.+) (\d+):(\d+)(?:-(\d+))?$/.exec(ref); if (!m) return ref;
    return (m[1] ? ["First ", "Second ", "Third "][m[1] - 1] : "") + m[2] + (m[2] === "Psalm" ? " " : ", chapter ") + m[3] + (m[5] ? ", verses " + m[4] + " to " + m[5] : ", verse " + m[4]);
  }
  const small = t => t.replace(/\bLORD\b/g, "Lord").replace(/\bGOD\b/g, "God");
  // What is said: a list of lines, and how long to wait after each, in milliseconds.
  function lines(G, kind) {
    const s = G.store.set;
    if (kind === "greeting") return [{ text: s.greeting, gap: 500 }];
    if (kind === "saying") return [{ text: "Funny saying: " + s.saying, gap: 600 }];
    if (kind === "quote") return [{ text: "Quote: " + s.quote[0] + " That's from " + s.quote[1] + ".", gap: 600 }];
    if (kind === "verse") return [{ text: "Bible verse of the day: " + sayRef(s.verse[1]) + ". " + small(s.verse[0]), gap: 600 }];
    return [{ text: "Joke: " + s.joke[0], gap: 1500 }, { text: s.joke[1], gap: 300 }];
  }
  const everything = G => [{ text: hello(G), gap: 200 }].concat(...KINDS.map(([k]) => lines(G, k)));
  // What the app says by itself when it opens.
  function opening(G, login) {
    if (login && G.S.login === "off") return [];
    return [{ read: login && G.S.login === "hello" ? [{ text: hello(G), gap: 200 }].concat(lines(G, "greeting")) : everything(G), login: !!login }];
  }

  const HELP = [
    "Rise and Grin says hello when you log in to your computer. Each time you get a greeting, a funny saying, a quote, a Bible verse of the day and a joke.",
    "They are different every time. Nothing comes twice until you have heard them all.",
    "Keys: R reads it all. N brings new ones. 1 to 5 read one of them: 1 greeting, 2 funny saying, 3 quote, 4 Bible verse, 5 joke. S is settings. F1 is this help.",
    "Escape stops the reading. Escape again goes back, or closes the app. If your screen reader is reading, Control stops it.",
    "To stop it from starting when you log in, open Settings.",
    "It works without the internet, and what you hear stays on your device."
  ];
  const START_HELP = { android: "On a phone, Android does not let an app open itself. When the phone has been turned on, Rise and Grin sends a notification, and you touch it to open the app.", web: "In a web browser it cannot start by itself. The Windows and Linux versions can." };
  const ABOUT = NAME + ", version " + VERSION + ". Copyright (C) 2026 Carol and Josh (jhdrummer3). Free software: GNU AGPL, version 3 or later. The Bible verses are from the King James Version.";
  function view(G) {
    const s = G.store.set, P = G.plat, back = { t: "button", act: "page:home", label: "Back", key: "escape" };
    if (G.page === "settings") {
      const items = [];
      if (P.canStart) items.push({ t: "check", act: "start", label: P.startLabel || "Start when I log in", value: !!P.starts() });
      items.push({ t: "entry", id: "name", act: "set:name", label: "Your name, for the hello (you can leave it empty)", value: G.S.name });
      if (P.canLogin) items.push({ t: "choose", act: "set:login", label: "When I log in, read", value: G.S.login, options: [["all", "Everything"], ["hello", "Only the greeting"], ["off", "Nothing"]] });
      items.push({ t: "choose", act: "set:talk", label: "Who reads", value: G.S.talk, options: [["auto", "My screen reader if it is on, otherwise the app"], ["voice", "Always the app's voice"], ["off", "Nobody"]] },
        { t: "choose", act: "set:rate", label: "Speed of the app's voice", value: G.S.rate, options: [[0.7, "Very slow"], [0.85, "Slow"], [1, "Normal"], [1.2, "A little faster"], [1.5, "Fast"], [1.8, "Very fast"], [2.2, "Fastest"]] },
        { t: "check", act: "set:large", label: "Large text", value: G.S.large }, { t: "check", act: "set:contrast", label: "High contrast", value: G.S.contrast }, back);
      return { id: "settings", title: "Settings", items };
    }
    if (G.page === "help") return { id: "help", title: "Help", items: HELP.concat(START_HELP[P.name] || [], ABOUT).map(text => ({ t: "text", text })).concat(back) };
    const items = [{ t: "button", act: "read", label: "Read it all", key: "r", main: true }];
    KINDS.forEach(([k, head]) => items.push({ t: "card", id: k, head, text: k === "quote" || k === "verse" || k === "joke" ? s[k][0] : s[k], sub: k === "quote" || k === "verse" || k === "joke" ? s[k][1] : "" }));
    items.push({ t: "button", act: "new", label: "New ones", key: "n" }, { t: "button", act: "page:settings", label: "Settings", key: "s" }, { t: "button", act: "page:help", label: "Help", key: "f1" });
    if (P.canQuit) items.push({ t: "button", act: "quit", label: "Close", key: "escape" });
    return { id: "home", title: hello(G), items };
  }
  function set(G, k, v) {
    if (k === "rate") v = Number(v); if (k === "name") v = String(v || "").slice(0, 40);
    if (OPTIONS[k] ? !OPTIONS[k].includes(v) : !(k in SETTINGS)) return [];
    if (G.S[k] === v) return []; G.S[k] = v; G.dirty = true; G.pv++; return k === "rate" ? [{ say: "This is how fast I read now." }] : [];
  }
  function act(G, a, value) {
    if (a === "read") return [{ read: everything(G) }];
    if (a === "new") { deal(G); G.page = "home"; G.pv++; return [{ read: everything(G).slice(1) }]; }
    if (a === "quit") return [{ quiet: true, quit: true }];
    if (a === "start") { G.pv++; return [{ start: !!value }]; }
    if (/^page:/.test(a)) { G.page = a.slice(5); G.pv++; return [{ quiet: true }]; }
    if (/^set:/.test(a)) return set(G, a.slice(4), value);
    return [];
  }
  // Keys. reading: something is being read now. Answers null when the key means nothing here.
  function key(G, k, reading) {
    if (k === "escape") return reading ? [{ quiet: true }] : G.page !== "home" ? act(G, "page:home") : G.plat.canQuit ? act(G, "quit") : null;
    if (k === "f1") return act(G, "page:help");
    if (G.page !== "home") return null;
    if (/^[1-5]$/.test(k)) return [{ read: lines(G, KINDS[k - 1][0]) }];
    const a = { r: "read", n: "new", s: "page:settings" }[k]; return a ? act(G, a) : null;
  }
  const cardName = it => it.head + ". " + small(it.text) + (it.sub ? " " + (it.id === "verse" ? sayRef(it.sub) + "." : it.id === "quote" ? "From " + it.sub + "." : it.sub) : "");
  return { NAME, VERSION, KINDS, LISTS, newApp, deal, view, act, key, opening, everything, lines, hello, sayRef, cardName, mark };
})();
