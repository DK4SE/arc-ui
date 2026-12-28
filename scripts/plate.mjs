/** The name plate at the top: the creature under the mouse, or the one that is targeted. */
import { setting, esc, fill } from "./shared.mjs";
import { knows, health } from "./portrait.mjs";

let root = null,
  over = null;

export function createPlate() {
  root = Object.assign(document.createElement("section"), { id: "arc-plate", className: "arc-ui", hidden: true });
  root.setAttribute("aria-label", "Creature");
  document.body.append(root);
}
export function hovering(object, inside) {
  if (inside) over = object;
  else if (over === object) over = null;
  drawPlate();
}
/** May this person read its name? As the token's own settings say. */
function named(token) {
  const { NONE = 0, HOVER = 30, ALWAYS = 50 } = CONST.TOKEN_DISPLAY_MODES ?? {},
    mode = token.displayName ?? NONE;
  return token.isOwner || mode === HOVER || mode === ALWAYS;
}
export function drawPlate() {
  if (!root) return;
  // A token can be gone while the mouse was on it.
  if (over?.destroyed) over = null;
  const { targets } = game.user,
    object = over ?? (targets?.size === 1 ? [...targets][0] : null),
    token = object?.document,
    show = !!token?.actor?.system?.attributes && object.visible !== false && setting("plate");
  root.hidden = !show;
  document.body.classList.toggle("arc-plate-on", show);
  if (!show) return;
  const { actor, disposition } = token,
    how = knows(actor, disposition),
    { classes, bar, text } = health(actor, how),
    side = { 1: "friend", [-1]: "foe" }[disposition] ?? "neutral",
    name = named(token) ? token.name : "Unknown creature";
  const effects = [...(actor.temporaryEffects ?? [])].slice(0, 10);
  root.className = `arc-ui ${side} ${classes}`;
  fill(
    root,
    `<h3>${esc(name)}</h3>${bar && `<span class="whose" data-is="${esc(actor.uuid)}">${bar}</span>`}${text ? `<p>${esc(text)}</p>` : ""}<div>${effects
      .map(e => `<img src="${esc(e.img)}" alt="${esc(e.name)}" title="${esc(e.name)}">`)
      .join("")}</div>`
  );
}
