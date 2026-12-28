/** A weapon of a set that leaves the sheet, dropped or thrown away, has its place again when it comes back. */
import { ID } from "./shared.mjs";
import { SUMMONED, holdable } from "./layout.mjs";

/** The set after a weapon came back as another item. Null when none of them was waiting for it. */
export function returned({ list, gone }, item) {
  const [id] =
    Object.entries(gone ?? {}).find(
      ([old, was]) => was?.name === item.name && was.type === item.type && list.some(ids => ids.includes(old))
    ) ?? [];
  return id ? { id, list: list.map(ids => ids.map(old => (old === id ? item.id : old))) } : null;
}
const mine = (item, userId) =>
  userId === game.user.id && item.parent?.documentName === "Actor" && item.parent.isOwner && holdable(item);
export function registerKeepsakes() {
  Hooks.on("deleteItem", (item, options, userId) => {
    const actor = item.parent,
      sets = mine(item, userId) && actor.getFlag(ID, "sets");
    // The whole creature may be going.
    if (!sets?.list?.flat().includes(item.id) || item.flags?.dnd5e?.dependentOn || !game.actors.has(actor.id)) return;
    actor.setFlag(ID, "gone", { [item.id]: { name: item.name, type: item.type } })?.catch?.(() => {});
  });
  Hooks.on("createItem", async (item, options, userId) => {
    const actor = item.parent,
      sets = mine(item, userId) && actor.getFlag(ID, "sets"),
      back = sets?.list && returned({ list: sets.list, gone: actor.getFlag(ID, "gone") }, item);
    if (!back) return;
    await actor.setFlag(ID, "sets", { ...sets, list: back.list });
    await actor.unsetFlag(ID, `gone.${back.id}`);
    const held = sets.active !== SUMMONED && back.list[sets.active]?.includes(item.id);
    if (!!item.system.equipped !== held) await item.update({ "system.equipped": held });
  });
}
