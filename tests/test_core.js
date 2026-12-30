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
let day = new Date(2027, 0, 1, 8), store = null; const got = {}; for (const k in all) got[k] = [];
for (let i = 0; i < 365; i++) { const G = CG.newApp(store, { name: "linux", now: () => day, fresh: true, canStart: true, starts: () => true }); for (const k in got) got[k].push([].concat(G.store.set[k])[0]); store = JSON.parse(JSON.stringify(G.store)); day = new Date(day.getTime() + 864e5); }
const runs = {}; for (const k in got) { const s = new Set(); let n = 0; for (const x of got[k]) { if (s.has(x)) break; s.add(x); n++; } runs[k] = n; }
assert(runs.quote === 365 && runs.verse === 365 && runs.joke === 365, JSON.stringify(runs)); assert(runs.saying === D.SAYINGS.length, "sayings " + runs.saying);
assert(runs.greeting >= D.GREETINGS.morning.length + D.GREETINGS.any.length, "greetings " + runs.greeting);
for (const k in got) for (let i = 30; i < 365; i++) assert(!got[k].slice(i - 30, i).includes(got[k][i]), k + " came back within 30 days");
assert(got.greeting[0].startsWith("Happy New Year"));
// The right greeting for the time of day, and the same set when the app is only opened again.
for (const [h, part] of [[3, "evening"], [4, "morning"], [11, "morning"], [12, "afternoon"], [16, "afternoon"], [17, "evening"], [23, "evening"]]) for (let i = 0; i < 40; i++) {
  const G = CG.newApp(null, { now: () => new Date(2027, 1, 3, h) }); assert(CG.hello(G).startsWith("Good " + part + ". It's Wednesday, February 3."), CG.hello(G)); assert(D.GREETINGS[part].concat(D.GREETINGS.any).includes(G.store.set.greeting)); }
const at = h => ({ name: "linux", now: () => new Date(2027, 1, 3, h), canQuit: true, canStart: true, starts: () => true }), A = CG.newApp(null, at(8)), B = CG.newApp(JSON.parse(JSON.stringify(A.store)), at(9)), C = CG.newApp(JSON.parse(JSON.stringify(A.store)), at(18));
assert.deepStrictEqual(A.store.set, B.store.set); assert.notDeepStrictEqual(A.store.set, C.store.set);
const old = A.store.set, ev = CG.key(A, "n"); assert(ev[0].read.length === 6); for (const k in all) assert.notDeepStrictEqual(old[k], A.store.set[k]);
A.S.name = "Josh"; assert(CG.hello(A).startsWith("Good morning, Josh.")); assert(CG.opening(A, true)[0].read.length === 7); 
// Every choice of boxes: exactly what is checked is read, in the same order, and it is kept.
const BOX = ["hello", "greeting", "saying", "quote", "verse", "joke"], START = { hello: /^Good /, saying: /^Funny saying: /, quote: /^Quote: /, verse: /^Bible verse of the day: /, joke: /^Joke: / };
CG.act(A, "page:settings"); for (let m = 0; m < 64; m++) {
  BOX.forEach((k, i) => CG.act(A, "set:hear_" + k, !!(m >> i & 1))); const Z = CG.newApp(JSON.parse(JSON.stringify(A.store)), at(8)), want = BOX.filter((k, i) => m >> i & 1), r = CG.opening(Z, true); if (!want.length) { assert(!r.length); continue; }
  const said = r[0].read.map(l => l.text); if (want.includes("joke")) assert.strictEqual(said.pop(), Z.store.set.joke[1]); assert.strictEqual(said.length, want.length); want.forEach((k, i) => assert(k === "greeting" ? said[i] === Z.store.set.greeting : START[k].test(said[i]), k + ": " + said[i]));
  assert(CG.everything(Z).length === 7);
}
CG.act(A, "page:home"); const from = login => BOX.filter(k => CG.newApp({ S: { login } }, at(8)).S["hear_" + k]).join(); assert(from("off") === "" && from("hello") === "hello,greeting" && from("all") === BOX.join() && from(undefined) === BOX.join());
CG.key(A, "s"); assert(CG.view(A).id === "settings" && CG.key(A, "n") === null); CG.key(A, "escape"); assert(CG.view(A).id === "home"); assert(CG.key(A, "escape", true)[0].quiet && !CG.key(A, "escape", true)[0].quit && CG.key(A, "escape")[0].quit);
for (const bad of [null, 5, "x", {}, { S: 3 }, { told: { joke: 4 } }, { set: { joke: 1 } }, { S: { rate: "fast", name: 7 } }]) CG.view(CG.newApp(bad, at(8)));
if (process.argv[2]) {
  const B66 = "Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles 2_Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans 1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians 2_Thessalonians 1_Timothy 2_Timothy Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation".split(" ").map(b => b.replace(/_/g, " "));
  const T = {}; for (const l of require("zlib").gunzipSync(fs.readFileSync(process.argv[2])).toString().split("\n")) { const p = l.split("\t"); if (p.length === 4) T[B66[p[0] - 1] + " " + p[1] + ":" + p[2]] = p[3].replace(/\u2019/g, "'"); }
  let off = 0; for (const [t, ref] of all.verse) { const m = /^(.+:)(\d+)(?:-(\d+))?$/.exec(ref); let w = []; for (let v = +m[2]; v <= +(m[3] || m[2]); v++) w.push(T[m[1] + v]); w = w.join(" "); if (w !== t && !w.includes(t.replace(/[.,;:]$/, ""))) { off++; console.log("not word for word: " + ref + "\n  " + t + "\n  " + w); } } assert(!off, off + " verses differ"); console.log("All " + all.verse.length + " verses are word for word.");
}
console.log("OK: " + Object.keys(all).map(k => all[k].length + " " + k + "s").join(", ") + ". One log-in a day: no repeat for " + JSON.stringify(runs) + " days.");
