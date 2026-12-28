/** The Initiative above the tokens: for a moment as the fight begins, or as long as it lasts. */
import { setting } from "./shared.mjs";
import { showsInitiative } from "./strip.mjs";
import { sign } from "./words.mjs";

/** How long it stays "as the fight begins", in milliseconds. */
const MOMENT = 8000;
const NOW = 0xffd766;
/** Token on the map → what stands above it. A child of the token: it moves, hides and goes with it. */
const shown = new Map();
/** Fight → until when its beginning lasts. */
const begun = new Map();

/** Does it show now? The first time a fight is seen under way, its beginning starts. */
export function showing(combat, how, now = Date.now()) {
  if (!combat?.started) {
    if (combat) begun.delete(combat.id);
    return false;
  }
  if (!begun.has(combat.id)) begun.set(combat.id, now + MOMENT);
  return how === "fight" || (how === "start" && now < begun.get(combat.id));
}
function drop(object) {
  const { box } = shown.get(object) ?? {};
  shown.delete(object);
  if (box && !box.destroyed) box.destroy({ children: true });
}
function place(object) {
  const { box } = shown.get(object) ?? {};
  if (!box || box.destroyed) return;
  const { tooltip } = object,
    // Foundry writes the elevation there.
    top = tooltip?.text ? tooltip.y - tooltip.height : -4;
  box.position.set((object.document.width * canvas.grid.size - box.width) / 2, top - box.height);
}
function put(object, text, turn) {
  const size = canvas.dimensions.uiScale ?? 1,
    is = `${text}/${turn}/${size}`,
    old = shown.get(object);
  if (old?.is !== is || old.box.destroyed) {
    drop(object);
    const box = sign(text, { dice: true, size: 0.9, ...(turn ? { color: NOW } : {}) });
    box.scale.set(size);
    object.addChild(box);
    shown.set(object, { box, is });
  }
  place(object);
}
let waiting = null;
export function drawInitiative() {
  const { combat } = game,
    how = setting("initiative"),
    on = canvas.ready && showing(combat, how),
    wanted = new Map();
  if (on)
    for (const fighter of combat.turns) {
      const object = fighter.token?.object;
      if (!object || object.destroyed || fighter.isDefeated || (fighter.hidden && !game.user.isGM)) continue;
      if (showsInitiative(fighter)) wanted.set(object, fighter);
    }
  for (const object of [...shown.keys()]) if (!wanted.has(object)) drop(object);
  for (const [object, fighter] of wanted)
    put(object, String(Math.floor(fighter.initiative)), fighter.id === combat.combatant?.id);
  if (on && how === "start" && !waiting)
    waiting = setTimeout(
      () => {
        waiting = null;
        drawInitiative();
      },
      Math.max(0, begun.get(combat.id) - Date.now()) + 20
    );
}
export function registerInitiative() {
  // The elevation or the size changed.
  Hooks.on("refreshToken", place);
  Hooks.on("canvasTearDown", () => {
    for (const object of [...shown.keys()]) drop(object);
  });
}
