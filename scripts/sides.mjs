/** Which side a creature is on, and in which colour it shows. */
import { setting } from "./shared.mjs";

export const SIDE_NAMES = { friend: "Ally", foe: "Enemy", neutral: "Neutral" };
const COLOURS = { friend: "#4fa85a", foe: "#cf4a40", neutral: "#d0a63a" };
/** A creature with a secret side counts as neutral: nobody learns it here. */
export const sideOf = token => ({ 1: "friend", [-1]: "foe" })[token?.disposition] ?? "neutral";
/** Whoever plays it: the one whose character it is comes before others who may move it. */
function playerOf(actor) {
  const players = [...(game.users ?? [])].filter(u => !u.isGM);
  return (
    players.find(u => u.character?.id === actor?.id) ??
    (actor?.hasPlayerOwner ? players.find(u => actor.testUserPermission?.(u, "OWNER")) : null)
  );
}
const HEX = /^#[0-9a-f]{6}$/i;
/** A colour for CSS, or "" for none. */
export function colourOf(token, actor = token?.actor) {
  const how = setting("sides");
  if (how !== "sides" && how !== "players") return "";
  const { color } = (how === "players" && actor && playerOf(actor)) || {},
    own = String(color?.css ?? color ?? "");
  return HEX.test(own) ? own : COLOURS[sideOf(token)];
}
