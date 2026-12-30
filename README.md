# Fun Words

Log in to your computer, and Fun Words says hello. Every time you get a greeting, a funny saying, a quote,
the Bible verse of the day and a joke, and every time they are different. Made for blind and sighted people alike:
everything on the screen is also spoken. For Windows, Linux and Android, and it also runs in a web browser.
Version 1.0.0 was called Rise and Grin.

## What is inside

- 195 greetings, for the morning, the afternoon, the evening and special days like Christmas.
- 201 funny sayings.
- 434 quotes, with who said them.
- 623 Bible verses from the King James Version, word for word.
- 519 clean jokes, with a short wait before the answer.

Nothing comes twice until you have heard all that fit. If you log in once a day, quotes, verses and jokes last more
than a year, funny sayings about 200 days, and greetings about four months.
The newest lines come first. Some of the quotes, verses and jokes are also in our app Sona Daily Wisdom.

## Starting when you log in

- Linux and Windows: it is switched on when you install it. The window opens as soon as you log in. If a screen
  reader is starting too, Fun Words waits until it is ready, so there are never two voices at once.
- To switch it off: Settings, Start when I log in. An update never switches it on again.
- In Settings, check the boxes for what you want to hear when it starts: good morning with the date, the greeting,
  the funny saying, the quote, the Bible verse, the joke. Everybody who logs in to the computer has their own choice.
- Android does not let an app open itself. You can switch on a notification that comes when the phone has been
  turned on; touch it to open the app. A web page cannot start by itself.

## Keys

- R: read it all. N: new ones. 1 to 5: greeting, funny saying, quote, Bible verse, joke.
- S: settings. F1: help. Escape: stop the reading, go back, or close.
- When your screen reader does the reading, its own key for silence stops it all, such as Control.

## Settings

Your name for the hello, who reads (your screen reader, the app's voice, or nobody), the speed of the app's voice,
large text and high contrast. Everything stays on your device. Fun Words never uses the internet.

## Install

Every release has:

- Windows: `FunWords-Setup.exe`, or `FunWords-Windows.zip`.
- Linux: `FunWords-Linux-Installer.sh`. Run `bash FunWords-Linux-Installer.sh`. It works on Arch, Debian,
  Ubuntu, Fedora and NixOS (Sona).
- Android: `FunWords.apk`.
- Web: `FunWords-Web.zip`. Unpack it, and open `index.html`.

## Tests

`node tests/test_core.js` checks that no line is there twice and plays a whole year of log-ins. The other files in
`tests` run the windows on a hidden screen, a log-in with a stand-in screen reader, what a screen reader gets from
the window, the Windows installer, and the Linux download on each Linux family.

Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL version 3 or later.
