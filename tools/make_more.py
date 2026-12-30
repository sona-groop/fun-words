#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Makes www/more.js: the Bible verses named below, copied word for word from the King James text of Lamp Bible,
# and then the verses, quotes and jokes of Sona Daily Wisdom that are not in this app yet.
#   python3 tools/make_more.py KJV.TSV.GZ WISDOM.JS
import gzip, json, re, sys

BOOKS = """Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles
2_Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel
Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans
1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians 2_Thessalonians 1_Timothy 2_Timothy
Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation""".replace("_", "~").split()
BOOKS = [b.replace("~", " ") for b in BOOKS]

REFS = """
Psalm 3:3; 3:5; 4:7; 5:3; 5:11; 5:12; 8:1; 8:3-4; 9:1; 9:9; 9:10; 13:6; 16:8; 16:11; 18:1; 18:2; 18:28; 18:30; 18:33; 19:1; 19:14;
20:4; 20:7; 23:4; 23:6; 24:1; 25:4; 25:5; 27:1; 27:4; 27:14; 28:7; 29:11; 30:5; 30:11; 31:24; 32:7; 32:8; 33:3; 33:12; 33:22; 34:1;
34:4; 34:8; 34:18; 34:19; 36:5; 36:7; 37:4; 37:5; 37:7; 37:23; 40:1; 40:3; 42:8; 46:1; 46:10; 47:1; 48:14; 51:10; 51:12; 55:22;
56:3; 57:7; 59:16; 61:2; 62:1; 63:3; 66:1-2; 67:1; 68:19; 71:8; 73:26; 84:11; 86:5; 89:1; 90:12; 90:14; 91:1; 91:2; 91:11; 92:1-2;
94:19; 95:1; 95:6; 96:1; 96:11; 98:4; 100:1-2; 100:4; 100:5; 103:1; 103:2; 103:8; 103:12; 104:33; 105:4; 107:1; 107:9; 108:3;
112:7; 113:3; 115:14; 116:1; 116:7; 117:1-2; 118:14; 119:11; 119:18; 119:105; 119:114; 119:165; 121:1-2; 121:3; 121:7-8; 122:1;
125:2; 126:2; 126:3; 126:5; 127:1; 133:1; 136:1; 138:3; 138:8; 139:9-10; 139:14; 139:17; 143:8; 143:10; 145:3; 145:9; 145:14;
145:18; 146:8; 147:1; 147:3; 147:4; 149:4; 150:3; 150:4; 150:5; 150:6;
Proverbs 3:5-6; 3:24; 4:18; 4:23; 10:12; 11:25; 12:25; 13:20; 14:23; 15:1; 15:13; 15:15; 15:17; 16:3; 16:9; 16:24; 17:1; 17:17; 17:22;
17:28; 18:10; 18:24; 19:17; 20:12; 22:1; 22:6; 24:16; 25:11; 25:25; 26:20; 27:2; 27:9; 27:17; 31:25;
Ecclesiastes 3:1; 3:4; 3:11; 4:9-10; 4:12; 7:8; 9:7; 9:10; 11:1; 11:7;
Genesis 1:3; 1:27; 1:31; 8:22; 9:13; 16:13; 18:14; 21:6; 28:15; 50:20; Exodus 14:14; 15:2; 20:12; 33:14; Leviticus 19:18;
Numbers 6:24-26; Deuteronomy 6:5; 31:6; 31:8; 33:27; Joshua 1:9; 24:15; Ruth 1:16; 1 Samuel 2:2; 16:7; 2 Samuel 22:31; 22:33;
1 Kings 8:56; 1 Chronicles 16:11; 16:34; 29:11; 2 Chronicles 7:14; 16:9; 20:15; Nehemiah 8:10; Esther 4:14; Job 8:21; 19:25; 23:10; 37:5;
Isaiah 9:2; 9:6; 12:2; 25:1; 26:3; 26:4; 30:15; 30:21; 35:1; 40:8; 40:28; 40:29; 40:31; 41:10; 41:13; 42:16; 43:2; 43:19; 46:4; 49:13; 49:15;
50:4; 52:7; 54:10; 55:6; 55:12; 58:11; 60:1; 61:10; 64:8; 65:24; Jeremiah 17:7; 29:11; 31:3; 33:3; Lamentations 3:22-23; 3:25;
Ezekiel 36:26; Daniel 6:26; Joel 2:23; Micah 6:8; 7:7; 7:8; Nahum 1:7; Habakkuk 3:18; 3:19; Zephaniah 3:17; Zechariah 4:10; Malachi 4:2;
Matthew 4:16; 5:4; 5:5; 5:7; 5:8; 5:9; 5:14; 5:16; 5:44; 6:21; 6:26; 6:33; 6:34; 7:7; 7:12; 9:29; 10:31; 11:28; 11:30; 17:20; 18:20; 19:14;
19:26; 21:22; 22:37; 28:20; Mark 4:39; 5:36; 9:23; 10:27; 10:45; 11:24; 12:31; 16:15; Luke 1:37; 2:10; 2:11; 2:14; 6:21; 6:31; 6:37; 6:38; 10:20;
11:9; 12:7; 12:32; 15:7; 18:27; 24:6; John 1:5; 1:14; 3:16; 4:14; 6:35; 8:12; 8:32; 8:36; 9:25; 10:10; 10:11; 10:27; 11:25; 13:34; 13:35;
14:1; 14:2; 14:6; 14:18; 14:27; 15:5; 15:9; 15:11; 15:12; 15:13; 16:22; 16:24; 16:33; 20:29; Acts 2:28; 16:25; 16:31; 17:28; 20:35;
Romans 1:16; 5:1; 5:8; 8:1; 8:18; 8:28; 8:31; 8:37; 8:38-39; 10:9; 12:2; 12:10; 12:12; 12:15; 12:21; 14:8; 15:7; 15:13;
1 Corinthians 2:9; 10:13; 10:31; 13:4; 13:7; 13:13; 15:57; 15:58; 16:13-14; 2 Corinthians 1:3-4; 3:17; 4:7; 4:18; 5:7; 5:17; 9:7; 9:8; 12:9; 13:11;
Galatians 5:1; 5:13; 5:22-23; 6:2; 6:9; Ephesians 2:8; 2:10; 3:20; 4:26; 4:29; 4:32; 5:2; 5:8; 5:19; 6:10; Philippians 1:3; 1:6; 2:4; 2:14; 4:4; 4:6;
4:7; 4:8; 4:11; 4:13; 4:19; Colossians 3:2; 3:12; 3:13; 3:14; 3:15; 3:16; 3:17; 3:23; 4:6; 1 Thessalonians 5:11; 5:16; 5:17; 5:18; 5:21;
2 Thessalonians 3:3; 3:16; 1 Timothy 4:12; 6:6; 2 Timothy 1:7; 4:7; Titus 3:5; Hebrews 4:12; 4:16; 10:23; 10:24; 11:1; 12:1; 12:2; 13:1; 13:2; 13:5; 13:6; 13:8;
James 1:2-3; 1:5; 1:17; 1:19; 1:22; 4:8; 4:10; 5:13; 5:16; 1 Peter 2:9; 3:8; 4:8; 4:10; 5:7; 2 Peter 3:18; 1 John 1:7; 1:9; 3:1; 3:18; 4:4; 4:7; 4:18; 4:19;
5:14; 3 John 1:2; Jude 1:2; Revelation 3:20; 21:4; 21:5; 22:21
"""

# From Daily Wisdom, but nearly the same as one here already, or not surely by the person named.
LEAVE_OUT = ("How far that little candle", "Your merry heart goes", "Thou hast made us for thyself", "Nearly all men can stand",
             "Why couldn't the pirate play cards", "What did one plate say", "Why did the potato win", "Why did the chicken join a band",
             "What did the tree wear to the pool party", "What do you call a bear that's stuck in the rain",
             "What do you call a dinosaur that is sleeping")

def words(t):
    return set(re.findall(r"[a-z]+", t.lower())) - set("the a an and of to in is it that for unto his he thou thy thee ye you your my me i him shall with be but not o".split())

def twin(t, have):
    """The Bible says some things twice, in nearly the same words. Each one is wanted once."""
    a = words(t)
    return any(len(a & b) / max(1, len(a | b)) >= 0.75 for b in have)

def main(kjv, wisdom):
    text = {}
    with gzip.open(kjv, "rt", encoding="utf-8") as f:
        for line in f:
            b, c, v, t = line.rstrip("\n").split("\t")
            text[int(b), int(c), int(v)] = t.replace("\u2019", "'")
    out, book, seen, told = [], None, set(), []
    for ref in re.split(r"\s*;\s*", REFS.strip().replace("\n", " ")):
        m = re.fullmatch(r"(?:((?:\d )?[A-Z][a-z]+) )?(\d+):(\d+)(?:-(\d+))?", ref)
        assert m, ref
        book = m[1] or book
        c, a, z = int(m[2]), int(m[3]), int(m[4] or m[3])
        keys = [(BOOKS.index(book) + 1, c, v) for v in range(a, z + 1)]
        assert not seen & set(keys), "twice: " + book + " " + ref
        seen |= set(keys)
        t = " ".join(text[k] for k in keys)
        if twin(t, told):
            continue
        told.append(words(t))
        out.append([t, book + " " + m[2] + ":" + m[3] + ("-" + m[4] if m[4] else "")])
    src = open(wisdom, encoding="utf-8").read()
    def pairs(name):
        block = re.search(r"var " + name + r" = \[\n(.*?)\n\];", src, re.S)[1]
        return json.loads("[" + re.sub(r"^\s*//.*$", "", block, flags=re.M).rstrip().rstrip(",") + "]")
    more = []
    for t, ref in pairs("VERSES"):
        m = re.fullmatch(r"(.+) (\d+):(\d+)(?:-(\d+))?(.*)", ref)
        assert m, ref
        name = {"Psalms": "Psalm"}.get(m[1], m[1])
        keys = {(BOOKS.index(name) + 1, int(m[2]), v) for v in range(int(m[3]), int(m[4] or m[3]) + 1)}
        if not keys & seen and not twin(t, told):
            seen |= keys
            told.append(words(t))
            more.append([t, ref])
    norm = lambda t: re.sub(r"[^a-z]", "", t.lower())
    own = open("www/lines.js", encoding="utf-8").read()
    def fresh(name, mine):
        have = [norm(p[0]) for p in json.loads("[" + re.search(r"const " + mine + r" = \[\n(.*?)\n\];", own, re.S)[1] + "]")]
        keep, dropped = [], []
        for p in pairs(name):
            if p[0].startswith(LEAVE_OUT):
                continue
            n = norm(p[0])
            hit = any(n == h or (len(n) > 14 and len(h) > 14 and (n in h or h in n)) for h in have)
            (dropped if hit else keep).append(p)
            if not hit:
                have.append(n)
        print(name, "kept", len(keep), "already here:", [d[0][:50] for d in dropped], file=sys.stderr)
        return keep
    quotes, jokes = fresh("QUOTES", "QUOTES"), fresh("JOKES", "JOKES")
    js = lambda name, rows: "const " + name + " = [\n" + ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows) + "\n];\n"
    with open("www/more.js", "w", encoding="utf-8") as f:
        f.write("// SPDX-License-Identifier: AGPL-3.0-or-later\n// Rise and Grin. Copyright (C) 2026 Carol and Josh (jhdrummer3).\n"
                "// Made by tools/make_more.py. The verses are from the King James Version, word for word. The MORE lists come\n"
                "// from Sona Daily Wisdom, by Carol and Josh too, and are used when the newer ones have all been told.\n\"use strict\";\n")
        f.write(js("VERSES", out) + js("MORE_VERSES", more) + js("MORE_QUOTES", quotes) + js("MORE_JOKES", jokes))
    print(len(out), "verses,", len(more), "more", file=sys.stderr)

main(*sys.argv[1:])
