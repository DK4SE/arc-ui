<img src="../assets/strip.webp" alt="" width="100%">

<p align="center"><a href="../README.md">Home</a> · <a href="guide.md">Guide</a> · <b>How it is made</b> · <a href="https://github.com/DK4SE/arc-core/tree/main/docs">Documents of ARC – CORE</a></p>

# How it is made

The bar holds no rules. It asks ARC what a creature can do, draws it, and hands every click back.

| File                                                  | Does                                                                          |
| ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| `core.mjs`                                            | Joins ARC: checks the contract, or says why the bar stays away                |
| `main.mjs`                                            | Starts everything, and draws again when something changed                     |
| `entries.mjs`, `layout.mjs`                           | What a creature can use; what it keeps on its bar, and its weapon sets        |
| `bar.mjs`, `actions.mjs`, `panels.mjs`, `popover.mjs` | The bar, what a button does, and what opens from it                           |
| `deeds.mjs`, `quiver.mjs`                             | The actions of everyone and their keys; what a weapon has to shoot            |
| `lamps.mjs`, `watchers.mjs`, `camera.mjs`             | The torch, where the enemies can look, and the view that follows the turn     |
| `fighter-menu.mjs`, `aid.mjs`, `arrangements.mjs`     | The menu of the turn order, help with a roll, and what is kept by name        |
| `patch.mjs`                                           | Changes what is on screen piece by piece, so that it can move                 |
| `rods.mjs`, `tips.mjs`                                | The red bars between the parts, and the tooltips                              |
| `party.mjs`, `strip.mjs`, `portrait.mjs`, `plate.mjs` | Portraits, turn order, and the name plate                                     |
| `motion.mjs`, `flash.mjs`, `waiting.mjs`              | Gentle steps of the tokens, the flash of a portrait, whom the table waits for |
| `keepsake.mjs`                                        | The place of a weapon that leaves the sheet and comes back                    |
| `own-pictures.mjs`, `extend.mjs`                      | Pictures of one's own, and the door for other modules                         |
| `themes.mjs`, `size.mjs`, `settings*.mjs`             | Black and white, how large, and the options                                   |
| `styles/bar.css`, `styles/carved.css`                 | Both looks; the Carved one on top                                             |

## The contract

`CONTRACT` in `core.mjs` is the number this bar was written for. ARC publishes its own in `api.ui.contract`. When it differs, `join()` returns nothing and the GM reads the reason. Raise the number here only after checking the bar against the new list in ARC's `scripts/ui/interfaces.mjs`.

## Rules of the house

- Use only what the contract lists. If something is missing, add it to ARC first.
- Never decide a rule here: ask `api.ui.issues(activity)`.
- Show what ARC already shows only once. The bar replaces, it does not repeat.
- Sizes, corners, shadows and times come from ARC's `--arc-…` measures. A test looks for loose ones.
- The settings window is dressed with ARC's `.arc-panel` and `.arc-row`: change them there.
- Foundry keeps the mouse off everything inside a `<button>`. A piece that is asked for by itself is named in the rule at the top of `bar.css`.
- Give a piece `data-is` when it stands for somebody: then it moves with them, and nobody else takes it over.
- A bug that is fixed gets a test. `npm test` needs nothing installed.
