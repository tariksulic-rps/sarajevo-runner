# Sarajevo Runner

A retro pixel-art typing game made for **IT Week 2026** at Richmond Park International Secondary School, Sarajevo.

Type the words, press **Space** after each one, and every correct word moves your runner through a snowy, pixel-art Sarajevo: past Sebilj, Vijećnica, the Latin Bridge, the Eternal Flame, the Avaz Twist Tower, the Trebević cable car, the Olympic bobsleigh track and Žuta tabija.

![Gameplay](docs/gameplay.png)

## Play

- **Online:** open the GitHub Pages link of this repository (Settings > Pages).
- **Offline:** download `index.html` and double-click it. It runs in Chrome or Edge with no install and no internet. Press **F11** for full screen.

## Features

- Words per minute, accuracy, XP, levels with fun titles, and streak bonuses
- The sky goes from day to night during the game, and checkpoints at real Sarajevo landmarks give bonus XP
- 2-minute games with 3 tries per student, where the best try counts (both can be changed in the settings)
- Copy-paste is blocked during a game
- Results are saved on the PC, and **Ctrl+Shift+E** on the start screen exports them as CSV
- Optional shared scoreboard in Google Sheets, with a live leaderboard for a projector (`index.html?board=1`)
- Test mode: `index.html?test=1` runs a 1-minute game and keeps its results separate

![Start screen](docs/start.png)

## Settings

Open `index.html` in a text editor and change the lines near the top of the script:

```js
const CONFIG = {
  SHEET_URL: 'PASTE_WEB_APP_LINK_HERE',   // optional scoreboard link, see below
  GAME_MINUTES: 2,
  MAX_TRIES: 3,
  EVENT_NAME: 'IT Week 2026',
};
```

## Scoreboard (optional)

Without a scoreboard link, the game works on its own and keeps each PC's results locally. To collect the results from many PCs in one Google Sheet:

1. Create a Google Sheet with three tabs: **Results**, **Test runs** and **Leaderboard**.
2. Go to [script.google.com](https://script.google.com), create a new project and paste in `scoreboard/Code.gs`.
3. Put your sheet's ID into `SHEET_ID`. The ID is the long part of the sheet's link: `/spreadsheets/d/<ID>/edit`.
4. Run `setup` once and allow access.
5. Click **Deploy > New deployment > Web app**, with *Execute as: Me* and *Who has access: Anyone*. Copy the link that ends in `/exec`.
6. Paste that link into `SHEET_URL` in `index.html`.

The scoreboard counts tries per name and surname, refuses extra tries, ignores duplicate results, and serves the leaderboard.

**Privacy:** the leaderboard link shows players' names to anyone who has it. Don't publish a copy of the game that has your school's link in it.

## Editing the code

The game is built from the files in `src/`:

| File | What it holds |
|---|---|
| `0-config.js` | Settings |
| `1-head.html` | Page layout and styles |
| `2-scene.js` | Pixel-art Sarajevo, the runner, and the landmarks, all drawn in code |
| `3-words.js` | Word list |
| `4-game.js` | Typing, scoring, XP and sounds |
| `5-flow.js` | Screens, tries, saving and the leaderboard |

After changing them, run `python build.py` to rebuild `index.html`.

---

Made by Tarik Sulić with Claude.
