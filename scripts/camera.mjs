/** The view goes to whoever acts now. Only on this scene, and never to a creature this person does not see. */
import { ID, setting, arc } from "./shared.mjs";

/** @param {string} how  "all", "mine" or "never" */
export function wanted(how, fighter) {
  const object = fighter?.token?.object;
  if (how === "never" || !object?.visible || (fighter.hidden && !game.user.isGM)) return false;
  return how === "all" || !!fighter.isOwner;
}
/** Is this one selected by itself when its turn comes? `how`: the setting "autoSelect". */
export function selects(how, fighter, user = game.user) {
  if (how === "never" || !fighter?.isOwner || !fighter.token?.object?.visible) return false;
  if (!user.isGM || how === "all") return true;
  return how === "npcs" && !fighter.actor?.hasPlayerOwner;
}
export function selectTurn(combat, changes) {
  if (combat !== game.combat || !combat.started || !("turn" in changes || "round" in changes)) return;
  const { combatant: fighter } = combat;
  // Not while a target is chosen: selecting would put the action away.
  if (canvas.ready && selects(setting("autoSelect"), fighter) && !arc().state().aiming)
    fighter.token.object.control({ releaseOthers: true });
}
export function followTurn(combat, changes) {
  if (combat !== game.combat || !combat.started || !("turn" in changes || "round" in changes)) return;
  const { combatant: fighter } = combat;
  // Whoever is choosing a target needs the map to stay where it is.
  if (!canvas.ready || !wanted(setting("camera"), fighter) || arc().state().aiming) return;
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  canvas
    .animatePan({ ...endOf(fighter.token), duration: quick ? 0 : 700 })
    ?.catch?.(err => console.warn(`${ID} | camera`, err));
}
/** The view goes along with a token that this person moves. */
export function followSteps(token, { destination } = {}, operation, user) {
  const object = token.object;
  if (!setting("cameraWalk") || !user?.isSelf || !object?.controlled || token.parent !== canvas.scene || !destination)
    return;
  const size = canvas.grid.size,
    to = { x: destination.x + (token.width * size) / 2, y: destination.y + (token.height * size) / 2 },
    far = Math.hypot(to.x - object.center.x, to.y - object.center.y),
    quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // As fast as Foundry moves a token: six squares in a second.
  canvas
    .animatePan({ ...to, duration: quick ? 0 : Math.max(250, (far / size / 6) * 1000) })
    ?.catch?.(err => console.warn(`${ID} | camera`, err));
}
/** The middle of a token where it really is, also while the screen still shows it on its way. */
export function endOf(token) {
  const { x, y } = token._source ?? token,
    { size } = canvas.grid;
  return { x: x + (token.width * size) / 2, y: y + (token.height * size) / 2 };
}
