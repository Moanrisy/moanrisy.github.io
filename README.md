# 1002045.xyz

My games and apps, on a site that works like a console home screen.

## Add a project

1. Put a 4:3 cover in `covers/` (960x720 `.webp`, or an `.svg`).
2. Add an entry to `projects.json`. Its place in the file is its place on the shelf.
3. Run the checks: `node --test tests/*.test.mjs`

| Field | What it is |
|---|---|
| `id` | short name used in links, like `#games/tank` |
| `section` | `games` or `apps` |
| `color` | background while it is selected; keep it light enough for black text |
| `pitch`, `facts` | text in English (`en`) and Indonesian (`id`) |
| `play` | address opened full screen by the Play button (optional) |
| `links` | other buttons, such as Download or Code; can be `[]` if there is a `play` |
| `credit` | who it builds on (optional) |

To host a game here, copy its finished build to `play/<id>/` and set `play` to `/play/<id>/`.
Build without source maps if the code is private. For Nesu Karo Bubble: `npx vite build --sourcemap false`.

## Test Warisan Laut in a real browser

The rules are tested with the other checks above. `tests/browser/warisan-laut.mjs` plays the game in Chrome,
at phone size and with real touches. The first lines of that file explain how to run it.

## Jangan Basi! leaderboard

- `netlify/functions/jangan-basi-scores.mjs` saves the top 20 in Netlify Blobs. It needs no setup and no password.
- To block a word or remove a name from the board, add it to a list in `netlify/leaderboard/name-filter.mjs` and publish.
- If you change the portions in `play/jangan-basi/js/config.js`, change the limits in `netlify/leaderboard/scores.mjs` too.

## Warisan Laut family code

- `netlify/functions/warisan-laut-save.mjs` keeps one save per family code in Netlify Blobs. It needs no setup and no password.
- The code is the only key: whoever has it can open and change that save. The storage only knows a hash of it.
- The rules are in `netlify/warisan-laut/family-save.mjs` (server) and `play/warisan-laut/js/online/sync.js` (game).
- To try it at home, run `node tests/browser/online-server.mjs 4546` and open http://localhost:4546/play/warisan-laut/.
  It forgets all codes when it stops. For a phone on the same Wi-Fi, set `HOST=0.0.0.0` first.
- `tests/browser/warisan-laut-online.mjs` plays it with two phones in Chrome.

## Run it locally

Any static server works, for example `python -m http.server 4545`, then open http://localhost:4545.
There is no build step. Fonts are under the SIL Open Font License (see `fonts/`).
