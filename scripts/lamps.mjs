/** Torches and lamps: each a button among the items, that lights it or puts it out. */
import { arc, esc, safely } from "./shared.mjs";
import { popover } from "./popover.mjs";

/** "1 h 20 min", from seconds. */
export function timeLeft(seconds) {
  const minutes = Math.max(0, Math.ceil(seconds / 60)),
    hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(" ");
}
/** What the tooltip says of it. */
export function stateOf({ lit, left, until }) {
  if (lit)
    return Number.isFinite(until)
      ? `Lit: ${timeLeft(until - (game.time?.worldTime ?? 0))} left. Click to put it out`
      : "Lit. Click to put it out";
  return `Click to light it${Number.isFinite(left) ? `: ${left} left` : ""}`;
}
/** The one that burns goes out; with only one, it is lit. Several: which one? For the key. */
export function lighting(anchor, token) {
  const lamps = arc().lights(token),
    lit = lamps.find(l => l.lit);
  if (!lamps.length) return ui.notifications.info("There is no torch or lamp on this sheet.");
  if (lit || lamps.length === 1) return arc().light(token, (lit ?? lamps[0]).item);
  const html = `<h4>Light</h4><div class="list">${lamps
    .map(
      ({ item, left }, n) =>
        `<button type="button" data-lamp="${n}"><img src="${esc(item.img)}" alt=""><span>${esc(item.name)}${Number.isFinite(left) ? ` (${left} left)` : ""}</span></button>`
    )
    .join("")}</div>`;
  return popover(anchor, html, {
    pick: ({ dataset: { lamp } }) => void safely("Light", () => arc().light(token, lamps[Number(lamp)].item))
  });
}
