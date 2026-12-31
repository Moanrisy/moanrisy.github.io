# Warisan Laut: design

**Why:** a relaxing fishing game to come back to, playable on a phone in portrait with one finger, published on 1002045.xyz, with code that is easy to learn from. Inspired by the fishing in Stardew Valley; all code, art, names and sounds are our own.

## Approved by the user
- Ask for the fisher's name first. First trip has free rod, bait and gas.
- Home (morning): sell, buy bait/gas/upgrades, collection, achievements, cemetery. **MULAI** button sits on the boat art.
- Sail from above: hold a finger behind the boat, and it sails away from it (changed 2027-01-01; before, it sailed to the finger). The boat turns slowly, like a real one, and slows down in sharp turns. PULANG still turns at once. Gas is only used while moving. The gas bar shows the gas needed to get home.
- Hints show fishing spots: bubbles, birds, jumping fish; each favours other fish.
- Drop anchor: the view switches to the side. Cast, tap on a bite, then the green-bar minigame (hold = up, let go = down).
- Out of gas at sea: the fisher dies and gets a grave (name, days, best fish). Only unsold fish are lost. The child gets a new name and keeps everything else.
- 24 Indonesian fish, 4 areas (pantai, karang, laut lepas, laut dalam), pagi/siang/malam, 2 seasons, rain, quality stars, treasure chests, upgrades (rod, engine, tank, fish box) plus better bait, about 15 achievements.
- Always free basic bait and a little gas each morning, so nobody is ever stuck at home.
- World in cozy pixel art. Fish in the water are only shadows. Caught fish and the collection use sharp SVG pictures.
- Game text in simple Indonesian. No build step. Autosave in the browser.
- Not pushed to `main` without asking.

## Approaches considered
1. KAPLAY draws everything: one system, but name input, long lists and sharp SVGs are awkward on a canvas.
2. **KAPLAY for the world, HTML for text and panels (builder's call):** real text input, scrolling and sharp fish for free.
3. HTML only: loses KAPLAY, which the user wants to learn.

## Builder's calls
- The coelacanth (*raja laut*) is a protected species, so the fisher photographs it, lets it go, and gets a reward.
- The trip is saved too: closing the page at sea resumes at sea.
- Night lasts until you go home and sleep, so the clock never hurts you.
- A PULANG button sails home by itself, so nobody has to hold a finger for a long time.
- Tapping too early while waiting does nothing (no punishment).

## Code map (`play/warisan-laut/`)
- `js/config.js` all balance numbers. `js/data/` fish, achievements, shop texts.
- `js/rules/` pure rules, no drawing, tested with Node. They change `save` and return events.
- `js/art/` pixel art as text (`palette.js`, `world-sprites.js`, `fishing-sprites.js`), `load-art.js`.
- `js/scenes/` KAPLAY drawing: harbour, sail, fishing. `js/ui/` HTML panels and HUD.
- `js/main.js` connects the parts. `fish/<id>.svg` sharp fish.

## Review focus
Closing the page at sea; damaged or blocked storage; strange names (empty, long, HTML); no money + no gas; phone keyboard shrinking the page; background tab giving a huge time step; two fingers at once.

## Added after the first playtest

- **Throwing:** hold LEMPAR to throw farther. The camera zooms out for long throws. TURUN and NAIK move the hook, and SENTAK! sets it when a fish bites. The shadows are the real fish: rare ones live farther away and deeper. Pulling the hook out of the water gives the bait back. Rules: `rules/swarm.js` and `rules/fishing.js`.
- **Storm:** on some trips (6% on dry days, 25% on rainy days, never in a fisher's first 3 days) clouds roll in from the open sea, at the top of the map. PULANG does not work then: the player steers home by hand. Sailing uses no gas in a storm, so there is only one danger at a time. Escaping gives 2 golden bait. Rules: `rules/storm.js`. Add `#badai` to the address to meet a storm on every trip.
- **Green bar:** harder, because every early fish was caught almost every time. Better rods now matter.

## Mantap

A catch where the fish never leaves the green bar is "Mantap!": +1 star, its own sound and text. The frame shines like gold until the chance is gone. The first 0.9 seconds do not count.

## More dangers

Never two at once, none in a fisher's first 3 days, always a warning first. About one trip in four that has no storm gets one of the first three, but it only happens if you go to its area at the right time. Numbers: `dangers` and `oldAge` in `config.js`. Rules: `rules/dangers.js`.

- **Whirlpool** (Laut Dalam): pulls slower than the slowest engine. Only 5 seconds in the middle is fatal. PULANG sails around it.
- **Big ship** (Laut Lepas, night): crosses through the place where you were, 10 seconds after its horn.
- **Giant squid** (Laut Dalam, night, while anchored): leave within 10 seconds.
- **Leak**: the second time that the player rams a small rock on one trip. Hold TIMBA and go home. PULANG never hits rocks.
- **Old age**: after 10 to 13 days the fisher dies in peace while sleeping. Nothing is lost, and the child gets Rp50.000.

To try one, add `#pusaran`, `#kapal`, `#cumi`, `#bocor`, `#tua` or `#badai` to the address and start a trip (for `#tua`: go to sleep). These links also give a little free help, such as gas.
