/** The order of the fight and of the party, what a portrait tells, and what other modules and files may put in. */
import test from "node:test";
import assert from "node:assert/strict";

const values = { enemyHealth: "state", partyOrder: [], pack: {}, arrangements: {} };
globalThis.game = {
  user: { id: "me", isGM: false },
  users: [],
  actors: new Map(),
  settings: { get: (_, key) => values[key], set: async (_, key, value) => (values[key] = value) }
};
globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
globalThis.Hooks = { on() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1 } };
const { between } = await import("../scripts/strip.mjs");
const { moved, inOrder } = await import("../scripts/party.mjs");
const { health, knows, wardOf } = await import("../scripts/portrait.mjs");
const { selects } = await import("../scripts/camera.mjs");
const { lossIn } = await import("../scripts/panels.mjs");
const { returned } = await import("../scripts/keepsake.mjs");
const { clean, changed } = await import("../scripts/own-pictures.mjs");
const { fromText, toText } = await import("../scripts/arrangements.mjs");
const { api, buttonsOf, marksOf } = await import("../scripts/extend.mjs");
const { timeAt, placeAt, pieceOf, registerMotion } = await import("../scripts/motion.mjs");
const { layoutOf, save } = await import("../scripts/layout.mjs");
const { damageOf, durationOf } = await import("../scripts/tips.mjs");

const turns = [
  ["a", 18],
  ["b", 12],
  ["c", 12],
  ["d", 5],
  ["e", null]
].map(([id, initiative]) => ({ id, initiative }));
/** The order after the change, as Foundry sorts it. */
const after = updates => {
  const at = c => updates.find(u => u._id === c.id)?.initiative ?? c.initiative ?? -Infinity;
  return [...turns].sort((x, y) => at(y) - at(x) || (x.id < y.id ? -1 : 1)).map(c => c.id);
};
test("dragged in the turn order, a fighter ends up exactly there", () => {
  for (const id of ["a", "b", "c", "d"])
    for (const target of ["a", "b", "c", "d"])
      for (const behind of [false, true]) {
        if (id === target) continue;
        const want = turns.map(c => c.id).filter(one => one !== id);
        want.splice(want.indexOf(target) + (behind ? 1 : 0), 0, id);
        assert.deepEqual(after(between(turns, id, target, behind)), want, `${id} to ${target}, ${behind}`);
      }
  assert.deepEqual(between(turns, "a", "a"), []);
  assert.deepEqual(between(turns, "a", "e"), [], "who has not rolled has no place yet");
});
test("the party in the order it was dragged to", () => {
  assert.deepEqual(moved(["a", "b", "c"], "c", "a"), ["c", "a", "b"]);
  assert.deepEqual(moved(["a", "b", "c"], "a", "c"), ["b", "c", "a"]);
  assert.deepEqual(moved(["a", "b"], "a", "x"), ["a", "b"]);
  const people = ["a", "b", "c"].map(id => ({ id }));
  assert.deepEqual(
    inOrder(people, ["c", "gone"]).map(p => p.id),
    ["c", "a", "b"]
  );
});
const monster = (value, max = 40) => ({
  system: { attributes: { hp: { value, max } } },
  isOwner: false,
  hasPlayerOwner: false
});
test("a monster's health in words, and nothing more than the GM allows", () => {
  const tell = (how, value) => health(monster(value), how).text;
  assert.deepEqual(
    [40, 30, 20, 10, 0].map(value => tell("tiers", value)),
    ["Unhurt", "Hurt", "Bloodied", "Critical", "Down"]
  );
  assert.deepEqual(
    [40, 30, 20, 10].map(value => tell("state", value)),
    ["", "", "Bloodied", "Bloodied"]
  );
  assert.equal(health(monster(30), "bar").count, "", "a bar has no numbers");
  assert.equal(health(monster(30), "numbers").count, "30/40");
  assert.equal(health(monster(30), "tiers").bar, "");
  values.enemyHealth = "none";
  assert.equal(knows(monster(5), -1), "none");
});
test("Arcane Ward beside the Hit Points", () => {
  const ward = { system: { identifier: "arcane-ward", uses: { value: 9, max: 13 } } };
  assert.equal(wardOf({ items: [ward] }), 9);
  assert.equal(wardOf({ items: [] }), null);
  assert.match(health({ ...monster(30), isOwner: true, items: [ward] }, "bar").text, /Arcane Ward 9/);
});
test("who is selected when their turn comes", () => {
  const token = { object: { visible: true } },
    hero = { isOwner: true, token, actor: { hasPlayerOwner: true } },
    orc = { isOwner: true, token, actor: { hasPlayerOwner: false } },
    gm = { isGM: true };
  assert.deepEqual(
    ["never", "mine", "npcs", "all"].map(how => [selects(how, hero, gm), selects(how, orc, gm)]),
    [
      [false, false],
      [false, false],
      [false, true],
      [true, true]
    ]
  );
  assert.equal(selects("mine", hero), true);
  assert.equal(selects("all", { ...orc, isOwner: false }), false, "a player never selects a monster");
});
test("-7 and +5 in the Hit Points", () => {
  assert.deepEqual(["-7", "+5", " − 3 ", "7", "-0", "x", "-1d6"].map(lossIn), [7, -5, 3, null, null, null, null]);
});
test("a weapon that comes back has its place again", () => {
  const gone = { old: { name: "Handaxe", type: "weapon" } },
    list = [["sword", "old"], []];
  assert.deepEqual(returned({ list, gone }, { id: "new", name: "Handaxe", type: "weapon" }), {
    id: "old",
    list: [["sword", "new"], []]
  });
  assert.equal(returned({ list, gone }, { id: "new", name: "Club", type: "weapon" }), null);
  assert.equal(returned({ list: [["sword"], []], gone }, { id: "new", name: "Handaxe", type: "weapon" }), null);
});
test("only a picture from Foundry's folders goes into the styles", () => {
  for (const good of ["icons/svg/sword.svg", "worlds/my world/cursor.png", "modules/x/a.WEBP"])
    assert.equal(clean(good), good);
  for (const bad of [
    "https://x.org/a.png",
    "//x.org/a.png",
    "/etc/a.png",
    "../a.png",
    'a").png',
    "a.png;x",
    "a.js",
    "",
    null
  ])
    assert.equal(clean(bad), null, String(bad));
  const pack = changed({}, "cursors", "melee", { image: "icons/a.png" });
  assert.deepEqual(changed(pack, "cursors", "melee", { x: 5 }).cursors, { melee: { image: "icons/a.png", x: 5 } });
  assert.deepEqual(changed(pack, "cursors", "melee", { image: "" }).cursors, {});
});
test("an arrangement as a file, and back", () => {
  values.arrangements = { Mine: { rows: 3, evil: 1 } };
  assert.deepEqual(fromText(toText("Mine")), { name: "Mine", data: { rows: 3 } });
  for (const bad of ["", "{}", "null", '{"arc":"arrangement","name":"x","data":{"rows":99}}'])
    assert.equal(fromText(bad), null);
});
test("another module adds buttons and marks, and one that fails is left out", () => {
  const { error } = console,
    said = [];
  console.error = (...all) => said.push(all);
  let pressed = null;
  assert.equal(api.register("empty"), false);
  api.register("good", {
    buttons: ({ actor }) => [
      { id: "x", name: `Wave at ${actor}`, run: about => (pressed = about.actor) },
      { id: "no" }
    ],
    marks: () => [{ img: "a.png", label: "A" }]
  });
  api.register("bad", {
    buttons: () => {
      throw new Error("no");
    }
  });
  const [only, ...more] = buttonsOf({ actor: "Ann" });
  buttonsOf({ actor: "Ann" });
  console.error = error;
  assert.equal(more.length, 0);
  assert.deepEqual([only.key, only.name, only.tab], ["ext:good:x", "Wave at Ann", "features"]);
  only.run();
  assert.equal(pressed, "Ann");
  assert.equal(marksOf({}).length, 1);
  assert.equal(said.length, 1, "told once");
  assert.equal(api.unregister("good"), true);
});
test("a gentle start and stop: the pieces join, and none runs backwards", () => {
  for (const whole of [40, 100, 700])
    for (const pieces of [1, 3, 7]) {
      const step = whole / pieces;
      let time = 0;
      for (let n = 0; n < pieces; n++) {
        const { stretch, easing } = pieceOf(n * step, (n + 1) * step, whole, 60);
        time += stretch * step;
        assert.ok(Math.abs(easing(0)) < 1e-6 && Math.abs(easing(1) - 1) < 1e-6);
        for (let t = 0; t < 1; t += 0.05) assert.ok(easing(t + 0.05) >= easing(t) - 1e-9);
      }
      assert.ok(Math.abs(time - timeAt(whole, whole, 60)) < 1e-6);
      assert.ok(time > whole, "it takes a little longer");
      assert.ok(Math.abs(placeAt(timeAt(whole / 3, whole, 60), whole, 60) - whole / 3) < 1e-6);
    }
});
test("each form of a druid has its own Custom tab, kept with the druid", async () => {
  const kept = {},
    read = (flags, key) => key.split(".").reduce((at, k) => at?.[k], flags),
    druid = { id: "d", isOwner: true, name: "Bael", getFlag: (_, key) => read(kept, key) };
  druid.setFlag = async (_, key, value) => {
    if (key === "layout") kept.layout = value;
    else (kept.forms ??= {})[key.split(".")[1]] = value;
  };
  game.actors.set("d", druid);
  const form = name => ({
    name,
    isPolymorphed: true,
    getFlag: (scope, key) => (scope === "dnd5e" ? "d" : key === "layout" ? ["old"] : undefined)
  });
  await save(druid, ["staff"]);
  assert.deepEqual(layoutOf(form("Bael (Wolf)")), ["old"], "a new form begins with what there was");
  await save(form("Bael (Wolf)"), ["bite", null]);
  assert.deepEqual(layoutOf(form("Bael (Wolf)")), ["bite"]);
  assert.deepEqual(layoutOf(form("Bael (Bear)")), ["old"]);
  assert.deepEqual(layoutOf(druid), ["staff"]);
});
test("damage and duration in a few words", () => {
  const activity = {
    labels: { damage: [{ label: "1d8 + 3 Slashing" }, { formula: "1d6" }], duration: "1 Minute" },
    duration: { units: "minute" }
  };
  assert.equal(damageOf(activity), "1d8 + 3 Slashing, 1d6");
  assert.equal(durationOf(activity), "1 Minute");
  assert.equal(durationOf({ labels: { duration: "Instantaneous" }, duration: { units: "inst" } }), "");
  assert.equal(damageOf(null), "");
});

test("only the steps over the ground are gentle: rising, turning and teleporting stay as Foundry does them", () => {
  Object.assign(values, { smooth: true, table: {} });
  globalThis.canvas = { grid: { size: 100 } };
  const seen = [],
    waypoints = [
      { x: 100, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 0, elevation: 10 }
    ];
  class Base {
    movementAnimationName = "move";
    document = { movement: { origin: { x: 0, y: 0, elevation: 0 }, passed: { waypoints } } };
    _getAnimationData = () => ({ x: 0, y: 0, elevation: 0 });
    _getAnimationDuration = (from, to) => Math.abs(to.x - from.x);
    animate(to, options) {
      seen.push(options.duration ?? null);
    }
  }
  const actions = { walk: { getAnimationOptions: () => ({}) }, blink: { teleport: true } };
  globalThis.CONFIG = { Token: { objectClass: Base, movement: { actions } } };
  registerMotion();
  const token = new CONFIG.Token.objectClass(),
    how = { name: "move", chain: true, action: "walk" };
  for (const step of waypoints) token.animate(step, how);
  token.animate({ rotation: 90 }, how);
  token.animate({ x: 900 }, { ...how, action: "blink" });
  assert.deepEqual(
    seen.map(ms => ms && Math.round(ms)),
    [160, 160, null, null, null]
  );
  values.smooth = false;
  token.animate({ x: 900 }, how);
  assert.equal(seen.at(-1), null);
});
