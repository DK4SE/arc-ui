/** The arrangement of the bar, the weapon sets, and the window for rolls. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.game = { user: { id: "me", isGM: false }, settings: { get: () => "all" } };
const layout = await import("../scripts/layout.mjs");
const { share, moved } = await import("../scripts/rods.mjs");
const { rangeOf } = await import("../scripts/tips.mjs");
const { outcome, showsGoal, rolls } = await import("../scripts/roll-window.mjs");

const shape = { rows: 2, columns: 4 };
const entry = (key, cost = "action") => ({ key, cost });
const actorWith = (items, flags = {}) => ({
  items: Object.assign([...items], { get: id => items.find(i => i.id === id) }),
  getFlag: (_, key) => flags[key],
  setFlag: async (_, key, value) => (flags[key] = value),
  updateEmbeddedDocuments: async (_, list) => {
    for (const u of list) items.find(i => i.id === u._id).system.equipped = u["system.equipped"];
  }
});
const weapon = (id, ...properties) => ({
  id,
  type: "weapon",
  system: { equipped: false, properties: new Set(properties) }
});

test("every place has a cell of its own, along the rows", () => {
  const cells = Array.from({ length: 14 }, (_, at) => layout.cellOf(at, shape));
  assert.equal(new Set(cells.map(c => `${c.row}/${c.column}`)).size, 14);
  assert.deepEqual(cells[5], { row: 1, column: 1 });
  assert.deepEqual(cells[8], { row: 0, column: 4 }, "beyond the end: a new column");
});
test("the common bar: weapons, features and spells on one side, items on the other", () => {
  const { main, items } = layout.sections({
    weapons: [entry("sword")],
    features: [entry("wind", "bonus"), entry("sense", "")],
    spells: [{ ...entry("spent"), off: true }, entry("bolt")],
    items: [entry("potion", "bonus"), entry("rope", "")]
  });
  assert.deepEqual(
    main.map(e => e.key),
    ["sword", "wind", "bolt", "spent"]
  );
  assert.deepEqual(
    items.map(e => e.key),
    ["potion"]
  );
});
test("a saved bar stays as it was arranged, and another begins empty", () => {
  assert.deepEqual(layout.layoutOf(actorWith([], { layout: [null, "a"] })), [null, "a"]);
  assert.deepEqual(layout.layoutOf(actorWith([])), []);
});
test("the red bars share the columns, and every part keeps some", () => {
  const sum = p => p.common + p.main + p.items;
  assert.deepEqual(share(15, { common: 4, items: 1 }), { common: 4, main: 10, items: 1 });
  assert.deepEqual(share(15, { common: 4, items: 20 }), { common: 4, main: 6, items: 5 });
  assert.deepEqual(share(15, { common: 4, items: 1 }, { common: 2, items: 6 }), { common: 2, main: 7, items: 6 });
  for (const total of [8, 15, 24])
    for (const chosen of [{}, { common: 40 }, { items: 40 }, { common: 0, items: 0 }, { common: 40, items: 40 }]) {
      const parts = share(total, { common: 7, items: 0 }, chosen);
      assert.equal(sum(parts), total);
      assert.ok(parts.common >= 1 && parts.main >= 2 && parts.items >= 1, JSON.stringify({ total, chosen, parts }));
    }
});
test("a red bar pushed against the other one stops there", () => {
  const parts = { common: 4, main: 8, items: 3 };
  assert.deepEqual(moved(parts, "common", 2), { common: 6, items: 3 });
  assert.deepEqual(moved(parts, "common", 99), { common: 10, items: 3 });
  assert.deepEqual(moved(parts, "common", -99), { common: 1, items: 3 });
  assert.deepEqual(moved(parts, "items", -2), { common: 4, items: 5 });
  assert.deepEqual(moved(parts, "items", -99), { common: 4, items: 9 });
  assert.deepEqual(moved(parts, "items", 99), { common: 4, items: 1 });
  assert.deepEqual(moved(parts, "common", 0.25), { common: 4.25, items: 3 }, "it follows the mouse between columns");
});
test("the range in a tooltip", () => {
  const of = range => rangeOf({ range });
  assert.deepEqual(
    [{ value: 150, long: 600, units: "ft" }, { reach: 5, units: "ft" }, { units: "self" }, { units: "" }, {}].map(of),
    ["150/600 ft", "5 ft", "Self", "", ""]
  );
});
test("two weapon sets, for someone with one saved too", () => {
  const { active, list } = layout.setsOf(actorWith([], { sets: { active: 1, list: [["a"]] } }));
  assert.deepEqual([active, list], [1, [["a"], []]]);
});
test("a set has two hands", () => {
  const items = [weapon("sword"), weapon("axe"), weapon("dagger"), weapon("maul", "two")],
    actor = actorWith(items),
    [sword, axe, dagger, maul] = items;
  assert.deepEqual(layout.withItem(actor, [], sword), ["sword"]);
  assert.deepEqual(layout.withItem(actor, ["sword"], axe), ["sword", "axe"]);
  assert.deepEqual(layout.withItem(actor, ["sword", "axe"], dagger), ["sword", "dagger"]);
  assert.deepEqual(layout.withItem(actor, ["sword", "axe"], maul), ["maul"]);
  assert.deepEqual(layout.withItem(actor, ["maul"], sword), ["sword"]);
  assert.equal(layout.withItem(actor, ["sword"], sword), null);
});
test("what a set no longer holds is put away", async () => {
  const items = [weapon("sword"), weapon("maul", "two")],
    actor = actorWith(items);
  items[0].system.equipped = true;
  const sets = layout.setsOf(actor),
    before = sets.list.flat();
  sets.list[0] = ["maul"];
  await layout.hold(actor, sets, 0, before);
  assert.deepEqual(
    items.map(i => i.system.equipped),
    [false, true]
  );
});
test("the result, without giving away a goal that is hidden", () => {
  const roll = { total: 12 };
  assert.equal(outcome(roll, 12, true).text, "Success");
  assert.equal(outcome(roll, 13, true).tone, "bad");
  assert.deepEqual(outcome(roll, 13, false), { text: "Rolled", tone: "" });
  assert.equal(outcome({ ...roll, parent: { isContentVisible: false } }, 13, true).secret, true);
});
test("who sees the goal follows dnd5e's own setting", () => {
  const see = (mode, gm) => ((game.settings.get = () => mode), showsGoal(gm));
  assert.deepEqual(
    [see("all", true), see("player", true), see("player", false), see("none", false)],
    [true, false, true, false]
  );
});
test("one person rolls for a creature: its player, else the GM", () => {
  const gm = { id: "gm", active: true, isGM: true },
    ann = { id: "ann", active: true, isGM: false },
    users = [gm, ann],
    actor = { testUserPermission: user => user === ann };
  game.users = Object.assign([...users], { activeGM: gm });
  const who = () => users.filter(u => ((game.user = u), rolls(actor))).map(u => u.id);
  assert.deepEqual(who(), ["ann"]);
  ann.active = false;
  assert.deepEqual(who(), ["gm"]);
});
