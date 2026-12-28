/** Arrangements by name: style, sizes and shape of the panels, on this computer. And copies of a Custom tab, on the creature. */
import { ID, setting } from "./shared.mjs";
import { SETTINGS } from "./settings.mjs";
import { save } from "./layout.mjs";

const SIMPLE = ["look", "icons", "columns", "rows", "setCount", "restOpacity", "barSize", "partySize", "stripSize"];
const named = name =>
  String(name ?? "")
    .trim()
    .slice(0, 40);

export const snapshot = () => ({
  ...Object.fromEntries(SIMPLE.map(key => [key, setting(key)])),
  split: { ...setting("split") }
});
/** Only what is an arrangement: from a file, or from another version. Null when nothing of it is. */
export function clean(data) {
  if (!data || typeof data !== "object") return null;
  const out = {};
  for (const key of SIMPLE) {
    const { range, choices } = SETTINGS[key],
      value = data[key];
    if (choices ? Object.hasOwn(choices, value) : Number.isFinite(value) && value >= range[0] && value <= range[1])
      out[key] = value;
  }
  if (data.split && typeof data.split === "object")
    out.split = Object.fromEntries(
      Object.entries(data.split).filter(
        ([k, n]) => ["common", "items"].includes(k) && Number.isInteger(n) && n >= 0 && n <= 24
      )
    );
  return Object.keys(out).length ? out : null;
}
export const arrangements = () =>
  Object.fromEntries(Object.entries(setting("arrangements")).filter(([, data]) => clean(data)));
export async function keep(name, data = snapshot()) {
  const id = named(name);
  if (id) await game.settings.set(ID, "arrangements", { ...setting("arrangements"), [id]: data });
  return id;
}
const put = async data => {
  for (const [key, value] of Object.entries(clean(data) ?? {})) await game.settings.set(ID, key, value);
};
export const apply = name => put(setting("arrangements")[name]);
/** As a file, and back from one: { name, data }, or null for a file of something else. */
export const toText = name =>
  JSON.stringify({ arc: "arrangement", name, data: setting("arrangements")[name] }, null, 2);
export function fromText(text) {
  try {
    const { arc, name, data } = JSON.parse(text) ?? {},
      good = arc === "arrangement" && clean(data);
    return good && named(name) ? { name: named(name), data: good } : null;
  } catch {
    return null;
  }
}
/** The GM: every player gets this one, once. What they change afterwards stays. */
export const forEveryone = name =>
  game.settings.set(ID, "start", { stamp: foundry.utils.randomID(), data: setting("arrangements")[name] });
export async function takeStart() {
  const { stamp, data } = setting("start");
  if (!stamp || game.user.isGM || stamp === setting("started")) return;
  await game.settings.set(ID, "started", stamp);
  await put(data);
}
export async function drop(name) {
  const { [name]: gone, ...rest } = setting("arrangements");
  await game.settings.set(ID, "arrangements", rest);
}

/* Copies of the Custom tab. A list, not an object: Foundry would merge the old names back in. */
export const copiesOf = actor => {
  const list = actor.getFlag(ID, "copies");
  return Array.isArray(list) ? list.filter(c => c?.name && Array.isArray(c.layout)) : [];
};
export function copy(actor, name, layout) {
  const id = named(name);
  return id ? actor.setFlag(ID, "copies", [...copiesOf(actor).filter(c => c.name !== id), { name: id, layout }]) : null;
}
export const forget = (actor, name) =>
  actor.setFlag(
    ID,
    "copies",
    copiesOf(actor).filter(c => c.name !== name)
  );
export const useCopy = (actor, name) => {
  const found = copiesOf(actor).find(c => c.name === name);
  return found ? save(actor, [...found.layout]) : null;
};
