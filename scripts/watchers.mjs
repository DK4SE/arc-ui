/** Where the enemies can look: while the mouse is on Hide, and while the creature hides. ARC draws it. */
import { setting, arc } from "./shared.mjs";

let peeking = false,
  shown = false;

/** Drawn again when something changed. Without a token it goes away. */
export function watch(token) {
  const on = !!token && setting("watchers");
  if (!on && !shown) return { seen: 0, unseen: 0 };
  shown = on;
  return arc().watch(on ? token : null, { always: peeking });
}
/** In words, for the tooltip of Hide. */
export function told({ seen, unseen }) {
  if (!seen && !unseen) return "";
  if (!seen) return "No enemy you see could spot you here";
  return `${seen} ${seen === 1 ? "enemy sees" : "enemies see"} you here`;
}
export function peekOver(root, token) {
  const isHide = event => event.target.closest?.("[data-basic=hide]");
  const look = (event, on) => {
    const b = isHide(event);
    if (!b || on === peeking || (!on && b.contains(event.relatedTarget))) return;
    peeking = on;
    const said = told(watch(token()));
    b.dataset.words ??= b.dataset.tooltip;
    b.dataset.tooltip = on && said ? `${b.dataset.words}. ${said}` : b.dataset.words;
  };
  for (const over of ["pointerover", "focusin"]) root.addEventListener(over, e => look(e, true));
  for (const out of ["pointerout", "focusout"]) root.addEventListener(out, e => look(e, false));
}
