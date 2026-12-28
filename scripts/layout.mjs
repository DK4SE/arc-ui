/** What each creature keeps on its own bar, and its weapon sets. Saved on the actor. */
import { ID, setting } from "./shared.mjs";

const isMacro = key => key?.startsWith("macro:");

/** The two parts of the common bar beside the actions of everyone. Only what costs something in a fight. */
export function sections(all) {
  const quick = e => ["action", "bonus", "reaction"].includes(e.cost),
    spells = [...all.spells.filter(e => !e.off), ...all.spells.filter(e => e.off)];
  const items = all.items.filter(quick);
  return {
    main: [...all.weapons, ...all.features.filter(quick), ...spells.filter(e => !e.unprepared)],
    items: [...items.filter(e => e.lamp), ...items.filter(e => !e.lamp)]
  };
}
/**
 * Where a place of the bar is. The first `rows` × `columns` places go along the rows, as they are read;
 * what is beyond them goes down the columns to the right, where the bar scrolls.
 */
export function cellOf(at, { rows, columns }) {
  const size = rows * columns;
  return at < size
    ? { row: Math.floor(at / columns), column: at % columns }
    : { row: (at - size) % rows, column: columns + Math.floor((at - size) / rows) };
}
/**
 * Where the Custom tab is kept. A transformed creature is a new actor each time: what is arranged for a form
 * stays with who it was before, by the name of the form.
 */
function homeOf(actor) {
  const first = actor.isPolymorphed && game.actors.get(actor.getFlag("dnd5e", "originalActor")),
    form = actor.name
      ?.toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "");
  return first?.isOwner && form ? { doc: first, key: `forms.${form}` } : { doc: actor, key: "layout" };
}
/** The list that is kept. A form without one begins with what the creature had. */
function keptFor(actor) {
  const { doc, key } = homeOf(actor),
    own = doc.getFlag(ID, key);
  return Array.isArray(own) ? own : actor.getFlag(ID, "layout");
}
export const arranged = actor => Array.isArray(keptFor(actor));
/** The bar this creature's player made, or an empty one. */
export const layoutOf = actor => (arranged(actor) ? [...keptFor(actor)] : []);

/** What a saved key stands for now: a button, a macro, or null when the creature cannot use it at the moment. */
export function resolve(key, byKey) {
  if (!isMacro(key)) return byKey.get(key) ?? null;
  const macro = fromUuidSync(key.slice(6));
  return macro ? { key, macro, name: macro.name, img: macro.img, hint: "Macro", cost: "" } : null;
}

export async function save(actor, layout) {
  const { doc, key } = homeOf(actor);
  while (layout.length && !layout.at(-1)) layout.pop();
  const done = await doc.setFlag(
    ID,
    key,
    layout.map(id => id ?? null)
  );
  if (doc !== actor) Hooks.callAll(`${ID}.refresh`);
  return done;
}
/** Put a key on a place. What was there goes to where the key came from. */
export function put(actor, layout, key, to, from = null) {
  const there = layout[to] ?? null,
    old = from ?? layout.indexOf(key);
  while (layout.length <= to) layout.push(null);
  if (old >= 0) layout[old] = there;
  layout[to] = key;
  return save(actor, layout);
}
export function add(actor, layout, key, size) {
  if (layout.includes(key)) return null;
  const free = Array.from({ length: size }, (_, n) => n).find(n => !layout[n]);
  return put(actor, layout, key, free ?? layout.length);
}
export function remove(actor, layout, at) {
  layout[at] = null;
  return save(actor, layout);
}
export const automaticAgain = actor => save(actor, []);

/** The key of something dropped from a sheet or the macro list. Null when it is not this creature's. */
export async function keyFromDrop(actor, data) {
  if (data?.type === "Macro") return `macro:${data.uuid}`;
  if (!["Item", "Activity"].includes(data?.type) || !data.uuid) return null;
  const doc = await fromUuid(data.uuid),
    item = doc?.item ?? doc,
    activity = doc?.item ? doc : [...(item?.system?.activities ?? [])][0];
  if (!item || !activity || !actor.items.get(item.id)) return null;
  return `${item.id}.${activity.id}|`;
}

/* Weapon sets */

export const SETS = { min: 2, max: 6 };
/** How many sets a creature has on this screen. */
export const setCount = () =>
  Math.max(SETS.min, Math.min(SETS.max, Math.trunc(Number(setting("setCount"))) || SETS.min));
/** Does it take both hands? */
export const isTwoHanded = item => !!item?.system.properties?.has?.("two");
export const holdable = item => item.type === "weapon" || item.system.type?.value === "shield";
/** Weapons that a spell made. They are a set of their own, which goes when the spell ends. */
export const SUMMONED = "summoned";
const summonedOf = actor => actor.items.filter(i => i.type === "weapon" && i.flags?.dnd5e?.dependentOn).map(i => i.id);
/**
 * The sets that are shown. More may be saved than there is room for, by another person or before: the one in use comes
 * first, then those with something in them. `kept` says where each one is saved, so that nothing of the others is lost.
 */
function fewer({ active, last, list }) {
  const count = setCount(),
    held = active === SUMMONED ? last : active,
    all = [...Array(Math.max(list.length, count)).keys()],
    order = [held, ...all.filter(n => list[n]?.length), ...all],
    kept = [...new Set(order)].slice(0, count).sort((a, b) => a - b),
    at = n => Math.max(0, kept.indexOf(n));
  return {
    active: active === SUMMONED ? SUMMONED : at(active),
    last: at(last),
    list: kept.map(n => [...(list[n] ?? [])]),
    kept,
    saved: list
  };
}
export function setsOf(actor) {
  const saved = actor.getFlag(ID, "sets"),
    summoned = summonedOf(actor);
  if (Array.isArray(saved?.list)) {
    // The spell is over: back to what was in hand before.
    const active = saved.active === SUMMONED && !summoned.length ? saved.last : saved.active;
    return { ...fewer({ active: active ?? 0, last: saved.last ?? 0, list: saved.list }), summoned };
  }
  const held = actor.items.filter(i => holdable(i) && i.system.equipped && !summoned.includes(i.id)).map(i => i.id);
  return { active: 0, last: 0, list: [held, ...Array.from({ length: setCount() - 1 }, () => [])], summoned };
}
/** The next set with something in it, round and round. `step`: -1 for the one before. Null when there is no other. */
export function besides({ active, list, summoned = [] }, step) {
  const ring = [...list, summoned],
    from = active === SUMMONED ? list.length : active;
  for (let n = 1; n < ring.length; n++) {
    const at = (from + step * n + ring.length * n) % ring.length;
    if (ring[at].length) return at === list.length ? SUMMONED : at;
  }
  return null;
}
/** Those that are not shown stay as they were. */
export function saveSets(actor, { active, last, list, kept = [...list.keys()], saved = [] }) {
  const all = [...saved],
    at = n => (n === SUMMONED ? n : kept[n]);
  for (const [n, ids] of list.entries()) all[kept[n]] = ids;
  return actor.setFlag(ID, "sets", { active: at(active), last: at(last), list: Array.from(all, ids => ids ?? []) });
}
const HANDS = 2;
/** A set with one more thing: what needs both hands is alone, and the last one makes room. Null when it is there already. */
export function withItem(actor, ids, item) {
  if (ids.includes(item.id)) return null;
  if (isTwoHanded(item) || ids.some(id => isTwoHanded(actor.items.get(id)))) return [item.id];
  return [...ids.slice(0, HANDS - 1), item.id];
}
/** The same, for one hand: 0 is the main one. What needs both hands is still alone. */
export function inPlace(actor, ids, item, at) {
  if (isTwoHanded(item) || ids.some(id => isTwoHanded(actor.items.get(id)))) return [item.id];
  const next = [ids[0], ids[1]].map(id => (id === item.id ? null : id));
  next[at] = item.id;
  return next.filter(Boolean);
}
/** Hold what is in this set, and put away what is only in the others. */
export async function hold(actor, sets, n, before = []) {
  const mine = new Set(n === SUMMONED ? sets.summoned : sets.list[n]),
    updates = [...new Set([...before, ...sets.list.flat(), ...sets.summoned])]
      .map(id => actor.items.get(id))
      .filter(item => item && !!item.system.equipped !== mine.has(item.id))
      .map(item => ({ _id: item.id, "system.equipped": mine.has(item.id) }));
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
  await saveSets(actor, {
    ...sets,
    active: n,
    last: n === SUMMONED ? (sets.active === SUMMONED ? sets.last : sets.active) : n
  });
}
