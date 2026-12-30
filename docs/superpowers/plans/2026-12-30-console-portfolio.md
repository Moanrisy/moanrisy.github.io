# Console portfolio implementation plan

**Goal:** replace the two-card page with the console portfolio.
**Architecture:** `projects.json` holds content, `js/nav.mjs` holds pure navigation rules, `js/main.mjs` draws and wires input.
**Tech stack:** HTML, CSS, browser modules, `node --test`. No dependencies.
**Spec:** `docs/superpowers/specs/2026-12-30-console-portfolio-design.md`

## Global constraints
- No build step or `package.json`; Netlify keeps serving the folder as it is.
- Every visible string exists in `en` and `id`.
- No source maps under `play/`.

## Review focus
- An unknown or stale `#hash` opens the first game.
- Blocked browser storage: everything still works, choices are just not remembered.
- `projects.json` fails to load: a message and a GitHub link, not a blank page.
- Holding an arrow key stops at the end of the shelf.
- Full screen refused (iPhone): the game still opens, with a Back button.

### Task 1: Navigation rules and content
Files: `js/nav.mjs`, `projects.json`, `tests/nav.test.mjs`, `tests/projects.test.mjs`
- [ ] Failing tests for `move(pos, dir, counts)`, `parseHash(hash, projects)`, `swipeDir(dx, dy)`; content tests for both languages, existing covers and no source maps
- [ ] Implement; `node --test tests/*.test.mjs` passes; commit

`pos` is `{zone: 0|1|2, index}` for tabs, actions, shelf. `counts` is the number of items in each zone; empty zones are skipped.

### Task 2: The page
Files: `index.html`, `css/style.css`, `js/main.mjs`, `js/sound.mjs`, `covers/`, `fonts/`
- [ ] Draw the stage and shelf from `projects.json`; keyboard, gamepad, mouse, swipe; player overlay; languages; sound
- [ ] Check in a browser at 1280x720 and 375x812, each control, both languages; commit

### Task 3: Hosted game and README
Files: `play/nesu-karo-bubble/`, `README.md`
- [ ] Build with `npx vite build --sourcemap false`, copy `dist/`; document adding a project; commit
