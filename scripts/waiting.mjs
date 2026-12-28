/** Whose answer everything waits for: a player who may take a Reaction, for example. Seen by whoever asked. */
import { ID, esc, icon } from "./shared.mjs";

const open = new Map();
let box = null;
export function registerWaiting() {
  box = Object.assign(document.createElement("div"), { id: "arc-waiting", className: "arc-ui", hidden: true });
  box.setAttribute("role", "status");
  document.body.append(box);
  Hooks.on("arc-core.asking", ({ id, waiting, user, names, actors = [] }) => {
    if (waiting) open.set(id, { who: user?.name, names, actors });
    else open.delete(id);
    box.hidden = !open.size;
    box.innerHTML = [...open.values()].map(line).join("");
    Hooks.callAll(`${ID}.refresh`);
  });
}
/** An hourglass on the portrait of whoever has to answer. */
export const awaited = actor =>
  [...open.values()].some(({ actors }) => actors.includes(actor?.uuid))
    ? `<span class="asked">${icon("hourglass-half")}</span>`
    : "";
export const line = ({ who, names }) =>
  `<p>${icon("hourglass-half")} Waiting for ${esc(names.join(", "))}${who ? ` <small>(${esc(who)})</small>` : ""}</p>`;
