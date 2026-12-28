# Tner: movement dictionary

One meaning, one movement, on every page. Code: `lib/move.ts`, `components/move/`, the last part of `app/globals.css`.

| Meaning | What moves | Where | Time |
|---|---|---|---|
| **Open** | It grows out of the thing you pressed | A home: its photo becomes the big photo of its page. Full-screen gallery: the photo grows. Menu, dropdown, contact list, chat, questions: a solid sheet unrolls from its button | 440 ms a home · 340 gallery · 220–260 the rest |
| **Close** | It goes back into that same thing, faster | The same places. Back from a home: the photo returns to its card, and the card keeps a ring for a moment | 340 · 300 · 130–180 |
| **Next** | One strip slides sideways, the way you pressed | Photos of a home, full-screen gallery, home page pictures, page 1 → 2 of the list | 420 ms |
| **Filter** | Homes that stay glide to their new seat; the others fade where they are | Property list, rent list, sorting | 380 ms |
| **Meet** | A big photo opens like a window, once | Large pictures of places only | 900 ms |
| **Press** | It gives way a little | Buttons, home cards | 140 ms |

Two curves: `--grow` (in its place) and `--travel` (across the screen).

## What does not move
Headings, prices, forms, maps, rows of cards, the header, numbers. Nothing moves by itself, nothing follows the mouse,
nothing waits for the scroll except "meet".

## Rules
- Keyboard: the result is there at once. Reduced motion: the same results without travel, nothing hidden.
- A second press never waits: it turns the movement round from where it is.
- A photo on its way is only shifted and scaled (`PhotoFlight`): nothing is drawn anew while it moves. What has to be drawn (its final size, the page without its own copy) is drawn before it starts.
- Phone: the list's filters unfold under their button, so the homes stay in view when a choice moves them. A home from far away comes in over the edge it was behind.
- A new part of the site picks a word from the table. If no word fits, it does not move.
