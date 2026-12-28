/** The view that follows, help with a roll, the menu of the turn order, companions, summoned weapons and arrangements. */
import test from "node:test";
import assert from "node:assert/strict";
const S = {};
globalThis.game = {
  user: { isGM: false },
  users: [],
  combat: null,
  settings: { get: (_, key) => S[key], set: async (_, key, value) => void (S[key] = value) }
};
const { wanted } = await import("../scripts/camera.mjs");
const { choices } = await import("../scripts/fighter-menu.mjs");
const { helpers, answers, lend } = await import("../scripts/aid.mjs");
const { masterOf } = await import("../scripts/party.mjs");
const { told } = await import("../scripts/watchers.mjs");
const { facts, about } = await import("../scripts/portrait.mjs");
const { setsOf, hold, besides, SUMMONED } = await import("../scripts/layout.mjs");
const { SETTINGS } = await import("../scripts/settings.mjs");
const { THEMES, applyTheme } = await import("../scripts/themes.mjs");
const kept = await import("../scripts/arrangements.mjs");

test("the view never goes to somebody this person does not see", () => {
  const fighter = more => ({ token: { object: { visible: true } }, isOwner: false, hidden: false, ...more });
  assert.equal(wanted("all", fighter()), true);
  assert.equal(wanted("mine", fighter()), false);
  assert.equal(wanted("mine", fighter({ isOwner: true })), true);
  assert.equal(wanted("never", fighter({ isOwner: true })), false);
  assert.equal(wanted("all", fighter({ hidden: true })), false);
  assert.equal(wanted("all", fighter({ token: { object: { visible: false } } })), false);
  assert.equal(wanted("all", fighter({ token: null })), false);
});
test("the menu of the turn order: a player gets less than the GM", () => {
  const fighter = {
      id: "a",
      initiative: 12,
      isOwner: false,
      token: { object: { visible: true } },
      actor: { testUserPermission: () => false }
    },
    combat = { started: true, combatant: { id: "b" } },
    ids = (f, user) => choices(f, combat, user).map(([id]) => id);
  assert.deepEqual(ids(fighter, { isGM: false }), ["target", "look", "ping"]);
  assert.deepEqual(ids({ ...fighter, isOwner: true, initiative: null }, { isGM: false }), [
    "target",
    "look",
    "ping",
    "roll"
  ]);
  assert.deepEqual(ids(fighter, { isGM: true }), [
    "target",
    "look",
    "ping",
    "turn",
    "change",
    "hide",
    "defeat",
    "remove"
  ]);
  assert.ok(!ids({ ...fighter, id: "b" }, { isGM: true }).includes("turn"));
});

const actor = (id, more = {}) => ({
  id,
  uuid: `Actor.${id}`,
  name: id,
  type: "character",
  token: {},
  statuses: new Set(),
  items: [],
  concentration: { effects: new Set() },
  testUserPermission: () => false,
  system: { attributes: { hp: { value: 9 } }, skills: { ste: { value: 0 } } },
  ...more
});
test("who can help with a roll", () => {
  const good = actor("Good", { system: { attributes: { hp: { value: 9 } }, skills: { ste: { value: 1 } } } }),
    priest = actor("Priest", { items: [{ type: "spell", identifier: "guidance", system: {} }] }),
    down = actor("Down", { system: { attributes: { hp: { value: 0 } }, skills: { ste: { value: 2 } } } }),
    me = actor("Me"),
    party = [me, good, priest, down],
    who = (...rest) => helpers(...rest, party).map(o => `${o.actor.name} ${o.way}`);
  assert.deepEqual(who(me, "ste", []), ["Good help", "Priest guidance"]);
  assert.deepEqual(who(me, "ste", ["help"]), ["Priest guidance"]);
  assert.deepEqual(who(me, undefined, []), [], "a save or a plain check");
  priest.concentration.effects.add({});
  assert.deepEqual(who(me, "ste", []), ["Good help"]);
  game.combat = { started: true };
  assert.deepEqual(who(me, "ste", []), []);
  game.combat = null;
});
test("the helper's own player answers, else the GM", () => {
  const gm = { isGM: true, active: true },
    ann = { active: true, character: { id: "Good" } },
    bob = { active: true },
    good = actor("Good", { testUserPermission: u => u === ann || u === bob });
  game.users = Object.assign([gm, bob, ann], { activeGM: gm });
  assert.equal(answers(good, bob), ann);
  assert.equal(answers({ ...good, isOwner: true }, bob), bob);
  ann.active = bob.active = false;
  assert.equal(answers(good, {}), gm);
});
test("what help does to the roll", () => {
  const one = lend({ bonus: ["+2"] }, { actor: { name: "Good" }, way: "help" }),
    two = lend(one, { actor: { name: "Priest" }, way: "guidance" });
  assert.deepEqual([two.advantage, two.lent, two.helped], [true, ["1d4"], ["help", "guidance"]]);
  assert.deepEqual(two.bonus, ["+2", "Help: Good", "+1d4 Guidance: Priest"]);
});
test("companions belong to who summoned them, or to the only player who has them", () => {
  const me = actor("Me"),
    you = actor("You"),
    pet = more => actor("Pet", { type: "npc", ...more }),
    summoned = uuid => pet({ flags: { dnd5e: { summon: { origin: uuid } } } });
  assert.equal(masterOf(summoned("Actor.Me.Item.x.Activity.y"), [me, you]), me);
  assert.equal(masterOf(summoned("Actor.Me2.Item.x"), [me, you]), null);
  const ann = { character: me },
    bob = { character: you };
  game.users = [ann, bob];
  assert.equal(masterOf(pet({ testUserPermission: u => u === bob }), [me, you]), you);
  assert.equal(masterOf(pet({ testUserPermission: () => true }), [me, you]), null);
});
test("what a portrait tells, safely", () => {
  const bless = { id: "e", name: "Concentrating: Bless" },
    mira = actor("<Mira>", {
      temporaryEffects: [bless, { id: "f", name: "Blessed" }],
      concentration: { effects: new Set([bless]), items: new Set([{ name: "Bless" }]) },
      system: {
        attributes: { ac: { value: 17 }, movement: { speeds: { walk: 30, fly: 60, swim: 0 }, units: "ft" } },
        skills: { prc: { passive: 14 } }
      }
    });
  assert.deepEqual(facts(mira), {
    ac: 17,
    passive: 14,
    speed: "30, fly 60",
    units: "ft",
    holds: "Bless",
    has: ["Blessed"]
  });
  assert.match(
    about(mira, { text: "9/9" }),
    /^<b>&lt;Mira&gt;<\/b>.*AC 17 · Passive Perception 14 · Speed 30, fly 60 ft.*Concentrating on Bless/
  );
});
test("how many see somebody who wants to hide", () => {
  assert.equal(told({ seen: 0, unseen: 0 }), "");
  assert.equal(told({ seen: 0, unseen: 2 }), "No enemy you see could spot you here");
  assert.equal(told({ seen: 1, unseen: 1 }), "1 enemy sees you here");
  assert.equal(told({ seen: 2, unseen: 0 }), "2 enemies see you here");
});
test("a summoned weapon is a set of its own, and what was in hand before comes back", async () => {
  const flags = {},
    weapon = (id, equipped, more = {}) => ({ id, type: "weapon", system: { equipped }, ...more }),
    items = [
      weapon("sword", true),
      weapon("bow", false),
      weapon("blade", false, { flags: { dnd5e: { dependentOn: "E" } } })
    ],
    hero = {
      items: Object.assign(items, { get: id => items.find(i => i.id === id) }),
      getFlag: (_, key) => flags[key],
      setFlag: async (_, key, value) => void (flags[key] = value),
      updateEmbeddedDocuments: async (_, list) =>
        list.forEach(u => (items.find(i => i.id === u._id).system.equipped = u["system.equipped"]))
    },
    held = () => items.filter(i => i.system.equipped).map(i => i.id);
  let sets = setsOf(hero);
  assert.deepEqual([sets.list[0], sets.summoned], [["sword"], ["blade"]]);
  sets.list[1] = ["bow"];
  await hold(hero, sets, 1);
  assert.deepEqual(held(), ["bow"]);
  sets = setsOf(hero);
  assert.equal(besides(sets, 1), SUMMONED);
  await hold(hero, sets, SUMMONED);
  assert.deepEqual(held(), ["blade"]);
  assert.equal(besides(setsOf(hero), 1), 0);
  assert.ok(!("summoned" in flags.sets));
  items.pop();
  assert.equal(setsOf(hero).active, 1);
});
test("an arrangement is kept, applied, and cleaned when it comes from a file", async () => {
  for (const [key, s] of Object.entries(SETTINGS)) S[key] = s.default;
  Object.assign(S, { split: { common: 4 }, arrangements: {} });
  assert.equal(await kept.keep("  Wide  "), "Wide");
  Object.assign(S, { columns: 9, split: {} });
  await kept.apply("Wide");
  assert.deepEqual([S.columns, S.split], [15, { common: 4 }]);
  assert.deepEqual(kept.clean({ columns: 900, rows: 2, look: "evil", places: { bar: { x: 0.5, y: 0 } } }), { rows: 2 });
  assert.equal(kept.clean("no"), null);
  assert.equal(kept.clean({ name: "colours" }), null);
  await kept.drop("Wide");
  assert.deepEqual(S.arrangements, {});
});
test("black or white, and an old theme becomes black", () => {
  const style = { setProperty: (name, value) => (style[name] = value) };
  globalThis.document = { documentElement: { style } };
  assert.deepEqual(Object.keys(THEMES), ["black", "white"]);
  assert.deepEqual(Object.keys(THEMES.black), Object.keys(THEMES.white));
  for (const [saved, used] of [
    ["white", "white"],
    ["violet", "black"],
    ["my:own", "black"]
  ]) {
    S.theme = saved;
    applyTheme();
    assert.equal(style["--sb-bg"], THEMES[used].bg);
    assert.equal(style["--arc-ink"], THEMES[used].text);
  }
});
test("with room for two of six weapon sets: the one in hand, and the next with something in it", () => {
  const of = (active, list, last = 0) => {
    const { active: now, list: two } = setsOf({ items: [], getFlag: () => ({ active, last, list }) });
    return [now, two];
  };
  assert.deepEqual(of(3, [[], ["a"], [], ["b"], ["c"], []]), [1, [["a"], ["b"]]]);
  assert.deepEqual(of(0, [["a"], [], [], [], ["b"], []]), [0, [["a"], ["b"]]]);
  assert.deepEqual(of(1, [["a"], ["b"]]), [1, [["a"], ["b"]]]);
  assert.deepEqual(of(5, [[], [], [], [], [], []]), [1, [[], []]]);
});
test("more weapon sets, and fewer again: nothing in them is lost", async () => {
  const flags = { sets: { active: 0, last: 0, list: [["a"], ["b"]] } },
    hero = {
      items: Object.assign([], { get: () => null }),
      getFlag: (_, key) => flags[key],
      setFlag: async (_, key, value) => void (flags[key] = value)
    };
  try {
    S.setCount = 4;
    let sets = setsOf(hero);
    assert.deepEqual(sets.list, [["a"], ["b"], [], []]);
    sets.list[3] = ["d"];
    await hold(hero, sets, 3);
    assert.deepEqual(flags.sets, { active: 3, last: 3, list: [["a"], ["b"], [], ["d"]] });
    S.setCount = 2;
    sets = setsOf(hero);
    assert.deepEqual([sets.active, sets.list], [1, [["a"], ["d"]]], "the one in hand stays in sight");
    sets.list[0] = ["z"];
    await hold(hero, sets, 0);
    assert.deepEqual(
      flags.sets,
      { active: 0, last: 0, list: [["z"], ["b"], [], ["d"]] },
      "the hidden one is still there"
    );
    S.setCount = 99;
    assert.equal(setsOf(hero).list.length, 6);
  } finally {
    S.setCount = 2;
  }
});
test("the colours of the sides, and of the players", async () => {
  const { colourOf, sideOf } = await import("../scripts/sides.mjs");
  const ana = { isGM: false, character: { id: "kess" }, color: { css: "#3366cc" } },
    kess = { id: "kess", hasPlayerOwner: true },
    ally = { disposition: 1, actor: kess },
    orc = { disposition: -1, actor: { id: "orc" } },
    { users } = game;
  game.users = [{ isGM: true, color: "#ffffff", character: { id: "orc" } }, ana];
  try {
    assert.equal(sideOf({ disposition: -2 }), "neutral", "a secret side is not told");
    S.sides = "none";
    assert.equal(colourOf(ally), "");
    S.sides = "sides";
    const green = colourOf(ally),
      red = colourOf(orc);
    assert.notEqual(green, red);
    S.sides = "players";
    assert.equal(colourOf(ally), "#3366cc");
    assert.equal(colourOf(orc), red, "nobody plays it");
    ana.color = "url(x)";
    assert.equal(colourOf(ally), green);
  } finally {
    game.users = users;
    S.sides = "sides";
  }
});
test("the Initiative above the tokens: when", async () => {
  const { showing } = await import("../scripts/initiative.mjs");
  const fight = { id: "f", started: false };
  assert.equal(showing(fight, "fight", 0), false);
  fight.started = true;
  assert.equal(showing(fight, "start", 1000), true);
  assert.equal(showing(fight, "start", 20000), false, "only its beginning");
  assert.equal(showing(fight, "fight", 20000), true);
  assert.equal(showing(fight, "never", 1001), false);
  fight.started = false;
  showing(fight, "start", 21000);
  fight.started = true;
  assert.equal(showing(fight, "start", 22000), true, "the same fight begun anew");
  assert.equal(showing(null, "fight"), false);
});
test("every setting has its page and a group", async () => {
  const { TABS } = await import("../scripts/settings.mjs");
  for (const [key, s] of Object.entries(SETTINGS)) assert.ok(TABS[s.tab] && s.group, key);
});
test("settings that come switched off, and those that need another", () => {
  assert.equal(SETTINGS.watchers.default, false);
  assert.ok(SETTINGS.words.default && SETTINGS.cursors.default);
  for (const s of Object.values(SETTINGS)) assert.ok(!s.needs || SETTINGS[s.needs]);
});
test("how long a torch still burns", async () => {
  const { timeLeft, stateOf } = await import("../scripts/lamps.mjs");
  assert.deepEqual([3600, 3540, 4800, 20, 0].map(timeLeft), ["1 h", "59 min", "1 h 20 min", "1 min", "0 min"]);
  game.time = { worldTime: 600 };
  assert.equal(stateOf({ lit: true, until: 3600 }), "Lit: 50 min left. Click to put it out");
  assert.equal(stateOf({ lit: false, left: 4 }), "Click to light it: 4 left");
  assert.equal(stateOf({ lit: false, left: null }), "Click to light it");
});
test("the chat box goes above the bar only where the bar lies over it", async () => {
  const { lift } = await import("../scripts/size.mjs"),
    bar = { left: 124, right: 1242, top: 620 };
  assert.equal(lift({ left: 1002, right: 1302, width: 300 }, bar, 768), 156);
  assert.equal(lift({ left: 1300, right: 1600, width: 300 }, bar, 768), 0);
  assert.equal(lift({ left: 0, right: 0, width: 0 }, bar, 768), 0, "nothing on screen");
  assert.equal(lift({ left: 1002, right: 1302, width: 300 }, undefined, 768), 0, "no bar");
});
test("the size follows the tighter side of the window", async () => {
  const { forWindow } = await import("../scripts/size.mjs");
  assert.deepEqual(
    [forWindow(1920, 1080), forWindow(2560, 1080), forWindow(3840, 2160), forWindow(800, 600)],
    [1, 1, 2, 0.6]
  );
});
