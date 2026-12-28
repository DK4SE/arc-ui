/** A portrait lights up red when its creature is hurt, and green when it is healed. */
import { setting } from "./shared.mjs";
import { knows } from "./portrait.mjs";

const last = new Map();
const hpOf = actor => {
  const { value, temp } = actor.system?.attributes?.hp ?? {};
  return Number.isFinite(value) ? value + (temp ?? 0) : null;
};
/** Remember what it has while it is drawn. Nobody else is watched. */
export function note(actor) {
  if (actor && !last.has(actor.uuid)) last.set(actor.uuid, hpOf(actor));
}
/** "hurt", "healed", or null when there is nothing to show this person. */
export function changeOf(actor) {
  if (!last.has(actor.uuid)) return null;
  const before = last.get(actor.uuid),
    now = hpOf(actor);
  last.set(actor.uuid, now);
  if (before === null || now === null || before === now || knows(actor) === "none") return null;
  return now < before ? "hurt" : "healed";
}
const LIGHT = {
  hurt: "brightness(1.6) sepia(1) hue-rotate(-50deg) saturate(7)",
  healed: "brightness(1.5) sepia(1) hue-rotate(60deg) saturate(4)"
};
export function registerFlash() {
  Hooks.on("updateActor", actor => {
    const what = changeOf(actor);
    if (!what || !setting("flash") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // After the panels were drawn again.
    setTimeout(() => {
      for (const face of document.querySelectorAll(`[data-actor="${actor.uuid}"] > img`))
        face.animate([{ filter: LIGHT[what], offset: 0 }], { duration: 700, easing: "ease-out" });
    }, 120);
  });
}
