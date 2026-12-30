# Console portfolio: design

**Why:** let people see, play and use what Moanrisy makes. It is for sharing, not for winning clients.

## What it is
A neobrutalist site that works like a game console's home screen. Three sections: Games, Apps, About.
The selected project fills the stage (title, pitch, facts, buttons, picture); a shelf of tiles sits below.

- Look: thick black borders, hard shadows, flat loud colours. The background takes the selected project's colour.
- Controls: arrow keys, gamepad, mouse, touch and swipe. Sounds are short and start muted.
- Play opens the game full screen on top of the site. Esc, the Back button or the browser's back returns.
- English, with an Indonesian switch that is remembered.
- Games: Nesu Karo Bubble (hosted at `/play/nesu-karo-bubble/`), Tank, Platformer (at their own addresses).
- Apps: drt (credited as a fork), Pray Timer, Clock-in Task.
- About: a short hello and a GitHub link.
- Adding a project: one entry in `projects.json` plus a cover image.

## Not doing
No contact or hiring page, blog, accounts, analytics or project detail pages.
Anti-goals: a menu that only works with a keyboard; a list that is a chore to update.

## Constraints
Static files, no build step, no third-party requests from the menu. Published builds carry no source maps.

## Approaches
- **Plain page + project list file (chosen):** same setup as before, least to break. We write the controls ourselves.
- **Astro:** good for long project pages, but adds a build step that is not needed yet.
- **Menu inside KAPLAY:** most game-like, but poor for phones, screen readers and search.

## Left to the builder
Fonts, exact colours, cover art, wording, sound design.
