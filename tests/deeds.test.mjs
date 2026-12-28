/** The actions of everyone, their keys, weapon sets by key, and the arrows on a bow. */
import test from "node:test";
import assert from "node:assert/strict";
const calls = [];
const api = {
  dash: () => calls.push("dash"),
  action: id => calls.push(`action ${id}`),
  actOn: id => calls.push(`on ${id}`),
  cancel: () => calls.push("cancel")
};
globalThis.game = { modules: { get: () => ({ active: true, api: { ui: api } }) }, keybindings: {} };
globalThis.ui = { notifications: { info: text => calls.push(text) } };
const { DEEDS, idle, waits, keyName, doDeed } = await import("../scripts/deeds.mjs");
const { besides } = await import("../scripts/layout.mjs");
const { loadOf, chip, loadDropped } = await import("../scripts/quiver.mjs");

const data = (more = {}) => ({
  token: {},
  actor: { statuses: new Set() },
  fight: true,
  state: { turn: true, action: true, aiming: null },
  ...more
});

test("every key is used once, and none that Foundry or dnd5e has with Shift", () => {
  const keys = [...Object.values(DEEDS).map(d => d.key), "KeyX", "KeyZ", "KeyV", "KeyP"];
  assert.equal(new Set(keys).size, keys.length);
  // Moving, panning, targets and waypoints keep their key with Shift; C is the chat, B and E are dnd5e's.
  for (const taken of ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyT", "KeyF", "KeyC", "KeyB"])
    assert.ok(!keys.includes(taken), taken);
});
test("why an action is no use now", () => {
  assert.equal(idle("dash", data({ fight: false })), "Only in a fight");
  assert.equal(idle("help", data({ fight: false })), "");
  assert.equal(idle("help", data({ state: { turn: true, action: false } })), "Your Action is spent");
  assert.equal(idle("break-free", data()), "Nothing holds you");
  assert.equal(idle("break-free", data({ actor: { statuses: new Set(["grappled"]) } })), "");
});
test("what is done to someone asks whom, and the same button again puts it away", () => {
  const aiming = id => ({ turn: true, action: true, aiming: { activity: { uuid: `arc-core.${id}` } } });
  calls.length = 0;
  doDeed(null, "dash", data());
  doDeed(null, "help", data());
  doDeed(null, "break-free", data());
  doDeed(null, "help", data({ state: aiming("help") }));
  doDeed(null, "unarmed", data({ state: aiming("grapple") }));
  doDeed(null, "dash", data({ fight: false }));
  assert.deepEqual(calls, ["dash", "on help", "action break-free", "cancel", "cancel", "Dash is only for a fight."]);
  assert.equal(waits("help", aiming("improvised")), false);
});
test("the name of a key", () => {
  assert.equal(keyName({ key: "KeyH", modifiers: ["Shift"] }), "Shift+H");
  assert.equal(keyName({ key: "F5" }), "F5");
  assert.equal(keyName(undefined), "");
});
test("the next weapon set skips the empty ones, both ways round", () => {
  const list = [["a"], [], ["b"], ["c"], [], []];
  assert.equal(besides({ active: 0, list }, 1), 2);
  assert.equal(besides({ active: 3, list }, 1), 0);
  assert.equal(besides({ active: 0, list }, -1), 3);
  assert.equal(besides({ active: 0, list: [["a"], [], []] }, 1), null);
});

const arrow = (id, quantity) => ({ item: { id, uuid: `Actor.x.Item.${id}`, name: id, img: `${id}.webp` }, quantity }),
  list = [arrow("Arrow", 12), arrow("Fire Arrow", 0)];
test("what a bow says about its arrows", () => {
  assert.equal(loadOf({ list, chosen: "Arrow" }), "Arrow: 12 left");
  assert.equal(loadOf({ list, chosen: null, out: true }), "No ammunition left for it.");
  assert.equal(loadOf({ list, chosen: null, none: true }), "Without ammunition");
  assert.equal(loadOf(null), "");
  assert.match(chip({ list, chosen: "Arrow" }), /Arrow\.webp.*>12</);
  assert.match(chip({ list, chosen: null, out: true }), /out.*>0</);
  assert.equal(chip(null), "");
});
test("arrows dropped on a bow are loaded, those of somebody else are not", async () => {
  const saved = [],
    entry = { ammo: { list }, activity: { id: "shot", item: { update: async u => saved.push(u) } } };
  assert.equal(await loadDropped(entry, { type: "Item", uuid: "Actor.x.Item.Arrow" }), true);
  assert.deepEqual(saved, [{ "flags.dnd5e.last.shot.ammunition": "Arrow" }]);
  assert.equal(await loadDropped(entry, { type: "Item", uuid: "Actor.y.Item.Arrow" }), false);
  assert.equal(await loadDropped({ ammo: null }, { type: "Item", uuid: "Actor.x.Item.Arrow" }), false);
  assert.equal(saved.length, 1);
});

test("a click on a weapon in hand attacks: the target at once, or whoever is clicked next", async () => {
  const { attackOf, strikeWith } = await import("../scripts/actions.mjs"),
    of = (id, mode) => ({ activity: { uuid: id, item: { id } }, mode }),
    attacks = [of("axe", "thrown"), of("axe"), of("fist")],
    token = { actor: {} },
    foe = { actor: { statuses: new Set(), system: { attributes: { hp: { value: 5 } } } } };
  assert.equal(attackOf(attacks, ["axe", "fist"], "axe"), attacks[1]);
  assert.equal(attackOf(attacks, ["axe", "fist"], "fist"), attacks[2]);
  assert.equal(attackOf(attacks, ["axe", "shield"], "shield"), attacks[1], "a shield leaves it to the weapon");
  assert.equal(attackOf(attacks, ["shield"], "shield"), null);
  const done = [];
  let aiming = null;
  Object.assign(api, {
    attacks: () => attacks,
    state: () => ({ aiming }),
    use: a => done.push(`use ${a.uuid}`),
    attack: (t, other, a) => done.push(`attack ${a.uuid} ${other === foe}`),
    cancel: () => done.push("cancel")
  });
  const click = () => strikeWith(null, token, ["axe", "fist"], "fist");
  game.user = { targets: new Set() };
  await click();
  game.user.targets = new Set([{ document: foe }]);
  await click();
  game.user.targets.add({ document: { actor: {} } });
  await click();
  foe.actor.system.attributes.hp.value = 0;
  game.user.targets = new Set([{ document: foe }]);
  await click();
  aiming = { activity: attacks[2].activity };
  await click();
  assert.deepEqual(done, ["use fist", "attack fist true", "use fist", "use fist", "cancel"]);
});

test("what is inside a button answers for itself, although Foundry keeps the mouse off it", async () => {
  const { readFileSync, readdirSync } = await import("node:fs"),
    at = name => new URL(`../${name}`, import.meta.url),
    css = readFileSync(at("styles/bar.css"), "utf8"),
    [, rule] = css.match(/\.arc-ui button > :is\(([^)]*)\) \{\s*pointer-events: auto/);
  for (const part of ["[data-hand]", ".ammo", "[data-tooltip]"]) assert.ok(rule.includes(part), part);
  // Whoever asks for a piece of a button: event.target.closest(...) with something that is not the button itself.
  const code = readdirSync(at("scripts"))
    .map(f => readFileSync(at(`scripts/${f}`), "utf8"))
    .join("\n");
  assert.match(code, /closest\("\[data-hand\]"\)/);
});

test("a higher slot says when it does nothing more", async () => {
  const { gains } = await import("../scripts/actions.mjs"),
    spell = (value, scaling) => ({
      system: { description: { value }, activities: [{ damage: { parts: scaling ? [{ scaling }] : [] } }] }
    });
  assert.equal(gains(spell("<p>You teleport up to 30 feet.</p>")), false);
  assert.equal(gains(spell("<strong>Using a Higher-Level Spell Slot.</strong> One more dart.")), true);
  assert.equal(gains(spell("Fire.", { mode: "whole", number: 1 })), true);
  assert.equal(gains(spell("Fire.", { mode: "whole", number: null, formula: "" })), false);
});
