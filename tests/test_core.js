// SPDX-License-Identifier: AGPL-3.0-or-later
// Fun Words. Copyright (C) 2026 Carol and Josh (jhdrummer3).
// Checks the lists (no line twice, nothing empty) and the dealing (nothing comes twice until all were told).
//   node tests/test_core.js [KJV.TSV.GZ]      with the Bible text, every verse is compared with it, word for word
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = ["lines.js", "more.js", "grin.js"].map(f => fs.readFileSync(path.join(__dirname, "..", "www", f), "utf8")).join("\n;\n");
const D = (0, eval)(src + "\n;({ CG, GREETINGS, SPECIAL, SAYINGS, QUOTES, JOKES, VERSES, MORE_VERSES, MORE_QUOTES, MORE_JOKES })"), { CG } = D;
const all = { greeting: [].concat(...Object.values(D.GREETINGS), Object.values(D.SPECIAL)), saying: D.SAYINGS, quote: D.QUOTES.concat(D.MORE_QUOTES), verse: D.VERSES.concat(D.MORE_VERSES), joke: D.JOKES.concat(D.MORE_JOKES) };
const norm = t => t.toLowerCase().replace(/[^a-z0-9]/g, ""), seen = new Map(), marks = {};
for (const k in all) { marks[k] = new Set(); for (const x of all[k]) {
  const parts = Array.isArray(x) ? x : [x]; assert(parts.length === (/greeting|saying/.test(k) ? 1 : 2) && parts.every(p => typeof p === "string" && p.trim() === p && p.length > 1), k + ": " + x);
  const n = norm(parts[0]); assert(!seen.has(n), "twice: " + parts[0]); seen.set(n, k); assert(!marks[k].has(CG.mark(x)), "same mark: " + parts[0]); marks[k].add(CG.mark(x));
  assert(!/[{}\[\]<>\u2013\u2014]/.test(parts.join("")), "odd sign: " + x);
} }
for (const [, ref] of all.verse) assert(/verse/.test(CG.sayRef(ref)), "how is this said: " + ref);
assert.strictEqual(CG.sayRef("1 John 4:7-8"), "First John, chapter 4, verses 7 to 8"); assert.strictEqual(CG.sayRef("Psalm 3:5"), "Psalm 3, verse 5");
// A year of log-ins, one each morning, with the app closed in between. No line comes twice before its list is empty.
let day = new Date(2027, 0, 1, 8), store = { skipped: true }; const got = {}; for (const k in all) got[k] = [];
for (let i = 0; i < 365; i++) { const G = CG.newApp(store, { name: "linux", now: () => day, fresh: true, canStart: true, starts: () => true }); for (const k in got) got[k].push([].concat(G.store.set[k])[0]); store = JSON.parse(JSON.stringify(G.store)); day = new Date(day.getTime() + 864e5); }
const runs = {}; for (const k in got) { const s = new Set(); let n = 0; for (const x of got[k]) { if (s.has(x)) break; s.add(x); n++; } runs[k] = n; }
assert(runs.quote === 365 && runs.verse === 365 && runs.joke === 365, JSON.stringify(runs)); assert(runs.saying === D.SAYINGS.length, "sayings " + runs.saying);
assert(runs.greeting >= D.GREETINGS.morning.length + D.GREETINGS.any.length, "greetings " + runs.greeting);
for (const k in got) for (let i = 30; i < 365; i++) assert(!got[k].slice(i - 30, i).includes(got[k][i]), k + " came back within 30 days");
assert(got.greeting[0].startsWith("Happy New Year"));
// The right greeting for the time of day, and the same set when the app is only opened again.
for (const [h, part] of [[3, "evening"], [4, "morning"], [11, "morning"], [12, "afternoon"], [16, "afternoon"], [17, "evening"], [23, "evening"]]) for (let i = 0; i < 40; i++) {
  const G = CG.newApp(null, { now: () => new Date(2027, 1, 3, h) }); assert(CG.hello(G).startsWith("Good " + part + ". It's Wednesday, February 3."), CG.hello(G)); assert(D.GREETINGS[part].concat(D.GREETINGS.any).includes(G.store.set.greeting)); }
const at = h => ({ name: "linux", now: () => new Date(2027, 1, 3, h), canQuit: true, canStart: true, starts: () => true }), A = CG.newApp(null, at(8)), B = CG.newApp(Object.assign(JSON.parse(JSON.stringify(A.store)), { skipped: true }), at(9)), C = CG.newApp(JSON.parse(JSON.stringify(A.store)), at(18));
CG.act(A, "skip"); assert.deepStrictEqual(A.store.set, B.store.set); assert.notDeepStrictEqual(A.store.set, C.store.set);
const old = A.store.set, ev = CG.key(A, "n"); assert(ev[0].read.length === 6); for (const k in all) assert.notDeepStrictEqual(old[k], A.store.set[k]);
A.S.name = "Josh"; assert(CG.hello(A).startsWith("Good morning, Josh.")); CG.act(A, "set:count", "all"); assert(CG.opening(A, true)[0].read.length === 7); 
// Every choice of boxes: exactly what is checked is read, in the same order, and it is kept.
const BOX = ["hello", "greeting", "saying", "quote", "verse", "joke"], START = { hello: /^Good /, saying: /^Funny saying: /, quote: /^Quote: /, verse: /^Bible verse of the day: /, joke: /^Joke: / };
CG.act(A, "page:settings"); for (let m = 0; m < 64; m++) {
  BOX.forEach((k, i) => CG.act(A, "set:hear_" + k, !!(m >> i & 1))); const Z = CG.newApp(JSON.parse(JSON.stringify(A.store)), at(8)), want = BOX.filter((k, i) => m >> i & 1), r = CG.opening(Z, true); if (!want.length) { assert(!r.length); continue; }
  const said = r[0].read.map(l => l.text); if (want.includes("joke")) assert.strictEqual(said.pop(), Z.store.set.joke[1]); assert.strictEqual(said.length, want.length); want.forEach((k, i) => assert(k === "greeting" ? said[i] === Z.store.set.greeting : START[k].test(said[i]), k + ": " + said[i]));
  assert(CG.everything(Z).length === 7);
}
// Taking turns: so many a day, the next ones the day after, the same ones all day, and nobody is left out.
const ALL5 = BOX.slice(1); let kept = { skipped: true }, days = 0;
const start = (d, h) => { const G = CG.newApp(kept, { name: "linux", now: () => new Date(2027, 0, d, h), fresh: true, canStart: true, starts: () => true }), r = CG.opening(G, true); kept = JSON.parse(JSON.stringify(G.store)); const s = r.length ? r[0].read.map(l => l.text) : []; return { G, kinds: ALL5.filter(k => k === "greeting" ? s.includes(G.store.set.greeting) : s.some(t => START[k].test(t))) }; };
for (let d = 1; d <= 10; d++) assert.deepStrictEqual(start(d, 8).kinds, [ALL5[(d - 1) % 5]]);   // all checked, one a day: the first setting
for (let m = 1; m < 32; m++) for (const count of ["1", "2", "3", "4", "all"]) {
  const mine = ALL5.filter((k, i) => m >> i & 1), n = count === "all" ? mine.length : Math.min(+count, mine.length), times = {}; kept = { skipped: true, S: Object.assign({ count }, ...ALL5.map((k, i) => ({ ["hear_" + k]: !!(m >> i & 1) }))) }; let before = [];
  for (let d = 1; d <= mine.length * 2; d++) { const a = start(d * 2, 8).kinds, b = start(d * 2, 19).kinds; days++; assert.deepStrictEqual(a, b, "the same ones all day"); assert(a.length === n && a.every(k => mine.includes(k))); a.forEach(k => { times[k] = (times[k] || 0) + 1; }); if (mine.length >= 2 * n) assert(!a.some(k => before.includes(k)), "different the next day"); before = a; }
  assert(mine.every(k => times[k] === 2 * n), "everyone has the same number of turns: " + JSON.stringify(times));
}
kept = { skipped: true }; start(1, 8); kept.S.hear_saying = false; assert.deepStrictEqual(start(2, 8).kinds, ["quote"]); kept.S.count = "2"; assert.deepStrictEqual(start(2, 9).kinds, ["quote", "verse"]); assert.deepStrictEqual(start(3, 9).kinds, ["greeting", "joke"]);   // changed on the way
console.log("Taking turns: " + days + " days OK.");
// Signing in: the name is asked once and is said, everybody has their own choices, turns and lines, and nobody gets lost.
{
  const again = (G, d, h) => CG.newApp(JSON.parse(JSON.stringify(G.store)), Object.assign(at(h), { fresh: true, now: () => new Date(2027, 1, d, h) })), text = e => e.filter(x => x.read).map(x => x.read.map(l => l.text).join(" ")).join(), kinds = e => ALL5.filter(k => k !== "greeting" && START[k].test((e.find(x => x.read) || { read: [] }).read.slice(1).map(l => l.text)[0] || ""));
  const enter = (G, n) => { CG.act(G, "typed", n); return CG.act(G, "signin"); }, names = G => CG.people(G).map(p => p.S.name).join();
  let G = again({ store: {} }, 1, 8); assert(CG.view(G).id === "signin" && /^Good morning\. .+What is your name/.test(text(CG.opening(G, true)))); assert(CG.key(G, "escape")[0].quit); CG.key(G, "f1"); CG.key(G, "escape"); assert(CG.view(G).id === "signin");
  assert(enter(G, "   ")[0].say && G.page === "signin"); assert(/^Good morning, Josh\. It's Monday/.test(text(enter(G, " Josh "))) && G.page === "home");
  G = again(G, 2, 13); assert(G.page === "home" && /^Good afternoon, Josh\. .+Funny saying: /.test(text(CG.opening(G, true))), "comes in by itself, and it is the next one's turn");
  CG.act(G, "set:hear_verse", false); CG.act(G, "set:large", true); CG.key(G, "w"); assert(G.page === "who"); CG.key(G, "n"); CG.key(G, "escape"); assert(G.page === "who"); CG.key(G, "escape"); assert(G.page === "home"); CG.key(G, "w"); CG.key(G, "n"); assert(/^Good afternoon, Carol\./.test(text(enter(G, "Carol"))) && G.S.hear_verse && G.S.large && names(G) === "Carol,Josh");
  G = again(G, 3, 19); assert(CG.view(G).id === "who" && /^Good evening\. .+Who is here\? .+1, Carol\. 2, Josh\. N, somebody new/.test(text(CG.opening(G, true)))); assert(CG.key(G, "3") === null && CG.key(G, "r") === null); const j = CG.key(G, "2"); assert(/^Good evening, Josh\./.test(text(j)) && kinds(j)[0] === "quote" && !G.S.hear_verse);
  G = again(G, 4, 8); const c = CG.key(G, "1"); assert(/^Good morning, Carol\./.test(text(c)) && kinds(c)[0] === "saying", "her own turn: " + kinds(c)); const old = G.store.set; CG.key(G, "w"); CG.key(G, "2"); CG.key(G, "w"); CG.key(G, "1"); assert(G.store.set === old, "the same lines when she comes back"); CG.key(G, "w"); CG.key(G, "n"); enter(G, "JOSH"); assert(names(G) === "Carol,Josh" && G.S.name === "Josh", "no second Josh");
  CG.act(G, "page:settings"); assert(CG.view(G).items.some(i => i.act === "page:remove")); CG.act(G, "page:remove"); CG.key(G, "escape"); assert(G.page === "settings"); CG.act(G, "page:remove"); CG.act(G, "remove"); assert(CG.view(G).id === "who" && names(G) === "Carol"); CG.key(G, "1"); assert(!CG.view(G).items.some(i => !i)); G = again(G, 5, 8); assert(G.page === "home" && G.S.name === "Carol");
  for (let i = 0; i < 30; i++) { CG.key(G, "w"); CG.key(G, "n"); enter(G, "Person " + i); CG.act(G, "page:home"); } assert(CG.people(G).length === 20 && new Set(names(G).split(",")).size === 20 && CG.people(again(G, 6, 8)).length === 20);
  G = again({ store: { S: { name: "Josh" }, others: [{ S: { name: "Carol", hear_quote: false } }] } }, 6, 8); CG.key(G, "2"); CG.act(G, "page:settings"); CG.act(G, "set:name", "Carol"); G = again(G, 6, 9); assert(CG.people(G).length === 2 && CG.people(G).filter(p => !p.S.hear_quote).length === 1, "the same name twice: both are kept");
  G = again({ store: { S: { login: "off" } } }, 7, 8); assert(!CG.opening(G, true).length, "whoever wanted silence is not asked aloud");
  CG.act(G, "skip"); G = again(G, 8, 8); assert(G.page === "home"); CG.key(G, "w"); CG.key(G, "n"); enter(G, "Ann"); assert(names(G) === "Ann", "a name for the one who had none"); console.log("Signing in OK.");
}
CG.act(A, "page:home"); const from = login => BOX.filter(k => CG.newApp({ S: { login } }, at(8)).S["hear_" + k]).join(); assert(from("off") === "" && from("hello") === "hello,greeting" && from("all") === BOX.join() && from(undefined) === BOX.join());
CG.key(A, "s"); assert(CG.view(A).id === "settings" && CG.key(A, "n") === null); CG.key(A, "escape"); assert(CG.view(A).id === "home"); assert(CG.key(A, "escape", true)[0].quiet && !CG.key(A, "escape", true)[0].quit && CG.key(A, "escape")[0].quit);
for (const bad of [null, 5, "x", {}, { S: 3 }, { told: { joke: 4 } }, { set: { joke: 1 } }, { S: { rate: "fast", name: 7, count: 9 }, turn: { after: "x" } }, { turn: 4 }, { others: 3 }, { others: [null, 4, { S: { name: "B" } }, { S: { name: "b" } }] }]) CG.view(CG.newApp(bad, at(8)));
if (process.argv[2]) {
  const B66 = "Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles 2_Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans 1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians 2_Thessalonians 1_Timothy 2_Timothy Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation".split(" ").map(b => b.replace(/_/g, " "));
  const T = {}; for (const l of require("zlib").gunzipSync(fs.readFileSync(process.argv[2])).toString().split("\n")) { const p = l.split("\t"); if (p.length === 4) T[B66[p[0] - 1] + " " + p[1] + ":" + p[2]] = p[3].replace(/\u2019/g, "'"); }
  let off = 0; for (const [t, ref] of all.verse) { const m = /^(.+:)(\d+)(?:-(\d+))?$/.exec(ref); let w = []; for (let v = +m[2]; v <= +(m[3] || m[2]); v++) w.push(T[m[1] + v]); w = w.join(" "); if (w !== t && !w.includes(t.replace(/[.,;:]$/, ""))) { off++; console.log("not word for word: " + ref + "\n  " + t + "\n  " + w); } } assert(!off, off + " verses differ"); console.log("All " + all.verse.length + " verses are word for word.");
}
console.log("OK: " + Object.keys(all).map(k => all[k].length + " " + k + "s").join(", ") + ". One log-in a day: no repeat for " + JSON.stringify(runs) + " days.");
