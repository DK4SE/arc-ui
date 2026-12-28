/**
 * Help with a roll, outside a fight: an ally who is good at that skill gives Advantage, one who knows Guidance gives 1d4.
 * The helper's own player says yes or no. In a fight both cost an action, so there they are taken from the bar.
 */
import { esc, tokenFor } from "./shared.mjs";
import { members } from "./party.mjs";

const HELPLESS = ["dead", "unconscious", "incapacitated", "stunned", "paralyzed", "petrified"];
const able = actor =>
  (actor.system.attributes?.hp?.value ?? 0) > 0 && !HELPLESS.some(s => actor.statuses?.has(s)) && !!tokenFor(actor);
const guidance = actor =>
  !actor.concentration?.effects?.size &&
  [...(actor.items ?? [])].some(i => i.type === "spell" && (i.identifier ?? i.system.identifier) === "guidance");

export const WAYS = {
  help: { label: "Help", gives: "Advantage" },
  guidance: { label: "Guidance", gives: "+1d4" }
};
/** Who can help with this skill, and how: [{ actor, way }]. `had`: ways already given, for neither counts twice. */
export function helpers(roller, skill, had = [], party = members()) {
  if (!skill || game.combat?.started) return [];
  return party
    .filter(a => a.id !== roller.id && able(a))
    .flatMap(actor => [
      !had.includes("help") && actor.system.skills?.[skill]?.value >= 1 && { actor, way: "help" },
      !had.includes("guidance") && guidance(actor) && { actor, way: "guidance" }
    ])
    .filter(Boolean);
}
/** Its player when they are here, else the GM. Null: nobody. */
export function answers(actor, me = game.user) {
  if (actor.isOwner && !me.isGM) return me;
  const players = game.users.filter(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
  return players.find(u => u.character?.id === actor.id) ?? players[0] ?? game.users.activeGM ?? null;
}
/** @returns {Promise<boolean>} */
export async function askFor({ actor, way }, roller, title) {
  const user = answers(actor);
  if (!user) return false;
  if (user === game.user) return true;
  const { label, gives } = WAYS[way];
  return !!(await foundry.applications.api.DialogV2.query(user, "confirm", {
    window: { title: `${label}: ${title}` },
    content: `<p>${esc(roller.name)} asks ${esc(actor.name)} for ${label} with ${esc(title)} (${gives}).</p>`
  }));
}
/** What it does to the roll. */
export const lend = (asked, { actor, way }) =>
  way === "help"
    ? {
        ...asked,
        helped: [...(asked.helped ?? []), way],
        advantage: true,
        bonus: [...(asked.bonus ?? []), `Help: ${actor.name}`]
      }
    : {
        ...asked,
        helped: [...(asked.helped ?? []), way],
        lent: [...(asked.lent ?? []), "1d4"],
        bonus: [...(asked.bonus ?? []), `+1d4 Guidance: ${actor.name}`]
      };
