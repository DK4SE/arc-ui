/** What a creature can use. Reads the actor, draws nothing. */
import { arc } from "./shared.mjs";

const COST = { action: "Action", bonus: "Bonus Action", reaction: "Reaction", legendary: "Legendary", lair: "Lair" };
const KINDS = {
  spell: "spells",
  feat: "features",
  consumable: "items",
  equipment: "items",
  tool: "items",
  loot: "items"
};

function uses(item, activity) {
  for (const u of [activity?.uses, item.system.uses])
    if (Number(u?.max) > 0) return { left: u.value ?? 0, max: Number(u.max) };
  return null;
}
/** Spell slots that exist: [{ key, level, value, max, pact }]. `key` is dnd5e's: "spell3", "pact". */
export function slots(actor) {
  return Object.entries(actor.system.spells ?? {})
    .map(([key, v]) => ({
      key,
      level: v.level ?? Number(key.replace(/\D/g, "")),
      value: v.value ?? 0,
      max: v.max ?? 0,
      pact: key === "pact"
    }))
    .filter(s => s.max > 0)
    .sort((a, b) => a.level - b.level || Number(a.pact) - Number(b.pact));
}
/** The slots that could pay for this spell now. */
export const slotsFor = (actor, item) => slots(actor).filter(s => s.value > 0 && s.level >= item.system.level);

/** Would a slot of a higher level do as well, and does the creature have one? */
const higher = (actor, item, activity) =>
  item.system.level > 0 && activity.canScale === true && slots(actor).some(s => s.level > item.system.level);

/** Can this spell be cast now? Cantrips always; the rest needs a slot or a use. */
export function castable(actor, item) {
  const { level, method } = item.system,
    left = uses(item);
  if (!level || left?.left > 0) return true;
  if (["atwill", "innate", "ritual"].includes(method)) return !left;
  return slotsFor(actor, item).length > 0;
}
const prepared = s => !s.level || !["spell"].includes(s.method ?? "spell") || !!s.prepared;
/** Does it have spells that it cannot cast today? */
export const hasUnprepared = actor =>
  [...actor.items].some(i => i.type === "spell" && !i.flags?.dnd5e?.cachedFor && !prepared(i.system));
const has = (item, property) => !!item.system.properties?.has?.(property);

/** The key stays the same for the same button on every copy of the actor. */
const keyOf = (activity, mode = "") => `${activity.item.id}.${activity.id}|${mode}`;
/** What the card describes: a feature such as Spellcasting has one activity for each spell, and the spell is meant. */
const describes = ({ cachedSpell, spell, item }) => cachedSpell?.uuid ?? spell?.uuid ?? item.uuid;
/** What it costs. ARC knows where dnd5e has it wrong. */
const priceOf = activity => arc()?.priceOf?.(activity) ?? activity.activation?.type ?? "";
const base = (activity, mode) => ({
  key: keyOf(activity, mode),
  uuid: describes(activity),
  activity,
  mode,
  cost: priceOf(activity),
  hint: COST[priceOf(activity)] ?? ""
});
/**
 * The picture the sheet shows. dnd5e gives every activity a drawing of its type, so that one does not count:
 * only a picture chosen for the activity (or the spell it casts) comes before the item's.
 */
export const picture = activity =>
  activity.img && activity.img !== activity.metadata?.img ? activity.img : activity.item.img;
const VERBS = { attack: "Attack", shoot: "Shoot", throw: "Throw" };
const weapon = ({ activity, mode, kind, name, ammo = null }) => ({
  ...base(activity, mode),
  tab: "weapons",
  name: `${VERBS[kind]}: ${name}`,
  img: activity.item.img,
  badge: kind === "throw" ? "Throw" : "",
  ammo
});

/* The same spell can be on a sheet three times: the spell, the feature that casts it, and the copy dnd5e makes for that. */

/** The spell a "cast" activity stands for: the copy on the sheet, or what its address leads to. */
function spellOf(activity) {
  if (activity.type !== "cast") return null;
  if (activity.cachedSpell) return activity.cachedSpell;
  const doc = activity.spell?.uuid ? fromUuidSync(activity.spell.uuid, { strict: false }) : null;
  return doc ?? null;
}
const isCopy = item => item.type === "spell" && !!item.flags?.dnd5e?.cachedFor;
/** Is this very spell already on the sheet as a spell? Then the feature brings nothing new. */
function plainSpell(actor, activity) {
  const at = activity.spell?.uuid ?? "",
    own = [...actor.items].filter(i => i.type === "spell" && !isCopy(i));
  return own.find(i => at.endsWith(`.Item.${i.id}`) && at.startsWith("Actor.")) ?? null;
}
/** A spell that a feature casts: among the spells, with the uses of the feature. */
function fromCast(activity, item) {
  const spell = spellOf(activity),
    u = uses(item, activity) ?? (spell?.system ? uses(spell) : null),
    hint = base(activity).hint;
  return {
    ...base(activity),
    tab: "spells",
    name: spell?.name ?? (activity.name || item.name),
    img: spell?.img ?? picture(activity),
    parts: null,
    hint: [hint, item.name].filter(Boolean).join(", "),
    level: spell?.system?.level ?? activity.spell?.level ?? 0,
    concentration: !!spell?.system && has(spell, "concentration"),
    ritual: false,
    badge: u ? `${u.left}/${u.max}` : "",
    off: !!u && u.left < 1
  };
}

function fromItem(actor, item, unprepared) {
  if (isCopy(item)) return [];
  const everything = [...(item.system.activities ?? [])].filter(a => a.canUse !== false),
    casts = item.type === "feat" ? everything.filter(a => a.type === "cast") : [];
  return [
    ...casts.filter(a => !plainSpell(actor, a)).map(a => fromCast(a, item)),
    ...itemButtons(
      actor,
      item,
      everything.filter(a => !casts.includes(a)),
      unprepared
    )
  ];
}
/** It has something to press, only not here: a spell that the sheet lists already. */
const plainly = item => [...(item.system.activities ?? [])].length > 0;
function itemButtons(actor, item, all, unprepared) {
  const tab = KINDS[item.type],
    waits = tab === "spells" && !prepared(item.system);
  if (!tab || !all.length || (waits && !unprepared)) return [];
  if (item.type === "equipment" && item.system.equipped === false) return [];
  const spell = tab === "spells",
    amount = item.type === "consumable" ? item.system.quantity : null;
  // A spell is one button, whatever its parts. Features and items show each one.
  return (spell ? all.slice(0, 1) : all).map((activity, n, list) => {
    const u = uses(item, activity),
      // The spells of a staff often have no name of their own.
      called = spellOf(activity)?.name ?? activity.name,
      own = list.length > 1 && called && called !== item.name;
    return {
      ...base(activity),
      tab,
      name: own ? `${item.name}: ${called}` : item.name,
      img: picture(activity),
      parts: spell && all.length > 1 ? all : null,
      level: spell ? item.system.level : null,
      concentration: has(item, "concentration"),
      ritual: spell && has(item, "ritual"),
      higher: spell && higher(actor, item, activity),
      badge: u ? `${u.left}/${u.max}` : amount > 1 ? String(amount) : "",
      unprepared: waits,
      off: spell ? waits || !castable(actor, item) : u ? u.left < 1 : amount === 0
    };
  });
}

/** A bar arranged earlier may hold the key of a button that is no longer drawn twice: it leads to the one that stayed. */
function remember(actor, spells) {
  for (const item of actor.items)
    for (const a of item.system.activities ?? []) {
      if (a.type !== "cast") continue;
      const kept = plainSpell(actor, a),
        e = spells.find(e => (kept ? e.activity.item.id === kept.id : e.activity === a)),
        copy = a.cachedSpell;
      if (!e || (!kept && item.type !== "feat")) continue;
      const others = [keyOf(a), ...[...(copy?.system.activities ?? [])].map(b => keyOf(b))];
      e.also = [...(e.also ?? []), ...others.filter(key => key !== e.key)];
    }
}
/** An action and a Legendary Action of the same name are two buttons: say which is which. */
function tellApart(list) {
  for (const e of list)
    if (e.cost && e.cost !== "action" && list.some(o => o !== e && o.name === e.name)) e.twin = true;
  for (const e of list) if (e.twin) e.name += ` (${e.hint || e.cost})`;
}

/** What has nothing to press: a click opens it. */
const passive = item => ({
  key: `passive:${item.id}`,
  uuid: item.uuid,
  item,
  activity: null,
  tab: "passives",
  name: item.name,
  img: item.img,
  cost: "",
  hint: "Passive",
  badge: "",
  off: false
});
/** The resources of a class, such as Channel Divinity or Rage: [{ name, img, uuid, left, max }]. */
export const pools = actor =>
  [...actor.items]
    .filter(i => i.type === "feat" && i.system.type?.value === "class")
    .map(i => ({ name: i.name, img: i.img, uuid: i.uuid, ...uses(i) }))
    .filter(p => p.max > 0);
/** What the tab of its own actions is called: its class, or "Class" for more than one. */
export function calling(actor) {
  const classes = [...actor.items].filter(i => i.type === "class");
  return classes.length === 1 ? classes[0].name : classes.length ? "Class" : "Actions";
}

/** A torch or a lamp: a click lights it or puts it out. `strike`: hitting somebody with it is in its menu. */
function lampOf(lamp) {
  const { item, lit, left } = lamp,
    own = [...(item.system.activities ?? [])];
  return {
    key: `light:${item.id}`,
    // A bar arranged earlier holds the keys of its activities.
    also: own.map(a => keyOf(a)),
    uuid: item.uuid,
    activity: null,
    lamp,
    strike: own.find(a => a.type === "attack") ?? null,
    tab: "items",
    name: item.name,
    img: item.img,
    cost: "action",
    hint: COST.action,
    badge: !lit && left > 1 ? String(left) : "",
    off: false
  };
}
/**
 * { weapons, spells, features, items, passives }, each a list of buttons.
 * `lamps`: its torches and lamps, as ARC counts them. `unprepared`: the spells it cannot cast today as well.
 */
export function entries(actor, attacks, { lamps = [], unprepared = false } = {}) {
  const out = { weapons: attacks.map(weapon), spells: [], features: [], items: lamps.map(lampOf), passives: [] };
  for (const item of actor.items) {
    if (lamps.some(l => l.item === item)) continue;
    const made = fromItem(actor, item, unprepared);
    for (const e of made) out[e.tab].push(e);
    if (item.type === "feat" && !made.length && !plainly(item)) out.passives.push(passive(item));
  }
  remember(actor, out.spells);
  tellApart(out.features);
  const byName = (a, b) => a.name.localeCompare(b.name);
  out.spells.sort((a, b) => a.level - b.level || byName(a, b));
  out.features.sort(byName);
  out.items.sort(byName);
  out.passives.sort(byName);
  return out;
}
