/**
 * A door for other modules: game.modules.get("arc-ui").api
 * Nothing of theirs is saved. What fails is told once in the console, and the bar goes on without it.
 */
import { ID } from "./shared.mjs";

const guests = new Map(),
  told = new Set(),
  TABS = ["weapons", "spells", "features", "items", "passives"];
const refresh = () => Hooks.callAll(`${ID}.refresh`);

export const api = {
  version: 1,
  /**
   * register("my-module", {
   *   buttons: ({ actor, token }) => [{ id, name, img, hint, tab, cost, badge, off, run }],
   *   marks: ({ actor }) => [{ img, label }]
   * })
   * tab: "features" (the first tab), "spells", "items" or "passives". cost: "action", "bonus" or "reaction".
   */
  register(source, { buttons, marks } = {}) {
    if (typeof source !== "string" || !source || ![buttons, marks].some(f => typeof f === "function")) return false;
    guests.set(source, { buttons, marks });
    refresh();
    return true;
  },
  unregister(source) {
    const was = guests.delete(source);
    if (was) refresh();
    return was;
  },
  refresh
};
function gather(what, about) {
  const out = [];
  for (const [source, guest] of guests) {
    if (typeof guest[what] !== "function") continue;
    try {
      for (const one of guest[what](about) ?? []) if (one) out.push({ source, ...one });
    } catch (err) {
      if (!told.has(`${source}.${what}`)) console.error(`${ID} | ${source}: ${what}`, err);
      told.add(`${source}.${what}`);
    }
  }
  return out;
}
/** Their buttons, as the bar's own are. */
export const buttonsOf = about =>
  gather("buttons", about)
    .filter(b => b.id && b.name && typeof b.run === "function")
    .map(b => ({
      key: `ext:${b.source}:${b.id}`,
      uuid: null,
      activity: null,
      run: () => b.run(about),
      tab: TABS.includes(b.tab) ? b.tab : "features",
      name: String(b.name),
      img: b.img ?? "icons/svg/item-bag.svg",
      cost: b.cost ?? "",
      hint: String(b.hint ?? ""),
      badge: String(b.badge ?? ""),
      level: null,
      off: !!b.off
    }));
export const marksOf = actor => gather("marks", { actor }).filter(m => m.img);
