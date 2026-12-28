/** The same spell is one button, wherever the sheet keeps its copies. */
import test from "node:test";
import assert from "node:assert/strict";
import { entries, pools, calling } from "../scripts/entries.mjs";
globalThis.fromUuidSync = () => null;

let n = 0;
function sheet() {
  const actor = { items: [], system: { spells: {} } };
  const add = (type, name, { activities = [{}], system = {}, flags = {} } = {}) => {
    const item = { id: `item${n++}`, type, name, img: "i", flags, actor };
    item.system = { properties: new Set(), ...system };
    item.system.activities = activities.map((a, i) => ({ id: `a${i}`, type: "utility", item, actor, ...a }));
    actor.items.push(item);
    return item;
  };
  return { actor, add };
}
const innate = { level: 3, method: "innate" };

test("a monster from Plutonium: the spell, its copy and Spellcasting are one button", () => {
  const { actor, add } = sheet(),
    fly = add("spell", "Fly", { system: innate }),
    copy = add("spell", "Fly", { system: innate, flags: { dnd5e: { cachedFor: "x" } } });
  const cast = { type: "cast", spell: { uuid: `Actor.other.Item.${fly.id}` }, cachedSpell: copy };
  const feature = add("feat", "Spellcasting", { activities: [cast] }),
    all = entries(actor, []);
  assert.deepEqual([all.spells.length, all.features.length], [1, 0]);
  assert.equal(all.spells[0].activity.item, fly);
  assert.ok(all.spells[0].also.includes(`${feature.id}.a0|`), "a bar arranged earlier still finds it");
});
test("a monster of the SRD: only Spellcasting has the spell", () => {
  const { actor, add } = sheet(),
    copy = add("spell", "Fireball", { system: innate, flags: { dnd5e: { cachedFor: "x" } } });
  add("feat", "Spellcasting", {
    activities: [
      { type: "cast", spell: { uuid: "Compendium.x.y.Item.z" }, cachedSpell: copy, uses: { max: "2", value: 1 } }
    ]
  });
  const all = entries(actor, []);
  assert.deepEqual(
    all.spells.map(e => [e.name, e.level, e.badge, e.off]),
    [["Fireball", 3, "1/2", false]]
  );
  assert.equal(all.features.length, 0);
});
test("the spells of a staff stay with the staff, each with its name", () => {
  const { actor, add } = sheet(),
    copies = ["Fireball", "Light"].map(name =>
      add("spell", name, { system: innate, flags: { dnd5e: { cachedFor: "x" } } })
    );
  add("equipment", "Staff", { activities: copies.map(cachedSpell => ({ type: "cast", spell: {}, cachedSpell })) });
  const all = entries(actor, []);
  assert.equal(all.spells.length, 0);
  assert.deepEqual(all.items.map(e => e.name).sort(), ["Staff: Fireball", "Staff: Light"]);
});
test("an action and a Legendary Action of one name can be told apart", () => {
  const { actor, add } = sheet();
  for (const type of ["action", "legendary"]) add("feat", "Command", { activities: [{ activation: { type } }] });
  assert.deepEqual(
    entries(actor, []).features.map(e => e.name),
    ["Command", "Command (Legendary)"]
  );
});
test("a feature with nothing to press is passive; one that only charges something is not lost", () => {
  const { actor, add } = sheet();
  add("feat", "Darkvision", { activities: [] });
  add("feat", "Second Wind", { activities: [{ activation: { type: "bonus" } }] });
  add("loot", "Gem", { activities: [] });
  const all = entries(actor, []);
  assert.deepEqual(
    all.passives.map(e => e.name),
    ["Darkvision"]
  );
  assert.deepEqual(
    all.features.map(e => e.name),
    ["Second Wind"]
  );
});
test("the tab is called after the class, and its resources have dots", () => {
  const { actor, add } = sheet();
  assert.equal(calling(actor), "Actions");
  add("class", "Cleric", { activities: [] });
  assert.equal(calling(actor), "Cleric");
  add("feat", "Channel Divinity", { system: { type: { value: "class" }, uses: { max: 2, value: 1 } } });
  add("feat", "Lucky", { system: { type: { value: "feat" }, uses: { max: 3, value: 3 } } });
  assert.deepEqual(
    pools(actor).map(p => [p.name, p.left, p.max]),
    [["Channel Divinity", 1, 2]]
  );
  add("class", "Fighter", { activities: [] });
  assert.equal(calling(actor), "Class");
});
test("a plus: the spell takes a higher slot, and the creature has one", () => {
  const { actor, add } = sheet(),
    known = level => ({ level, method: "spell", prepared: 1 });
  actor.system.spells = { spell1: { value: 2, max: 4 }, spell2: { value: 0, max: 2 } };
  add("spell", "Bless", { system: known(1), activities: [{ canScale: true }] });
  add("spell", "Shield", { system: known(1), activities: [{ canScale: false }] });
  add("spell", "Web", { system: known(2), activities: [{ canScale: true }] });
  add("spell", "Light", { system: known(0), activities: [{ canScale: true }] });
  assert.deepEqual(
    entries(actor, [])
      .spells.filter(e => e.higher)
      .map(e => e.name),
    ["Bless"]
  );
});
test("a torch is one button among the items: it lights, and hitting with it is in its menu", () => {
  const { actor, add } = sheet(),
    torch = add("consumable", "Torch", { activities: [{ type: "attack" }], system: { quantity: 3 } });
  add("consumable", "Rope", { system: { quantity: 1 } });
  const lamp = { item: torch, lit: false, left: 3, until: null, why: null },
    [, e] = entries(actor, [], { lamps: [lamp] }).items;
  assert.deepEqual([e.name, e.badge, e.strike.type, e.activity], ["Torch", "3", "attack", null]);
  assert.deepEqual(e.also, [`${torch.id}.a0|`], "a bar arranged earlier still finds it");
  assert.equal(entries(actor, [], { lamps: [{ ...lamp, lit: true }] }).items[1].badge, "");
});
test("spells that are not prepared show only when asked for, and cannot be cast", () => {
  const { actor, add } = sheet();
  actor.system.spells = { spell1: { value: 2, max: 4 } };
  add("spell", "Entangle", { system: { level: 1, method: "spell", prepared: 0 } });
  assert.equal(entries(actor, []).spells.length, 0);
  const [e] = entries(actor, [], { unprepared: true }).spells;
  assert.deepEqual([e.off, e.unprepared], [true, true]);
});
