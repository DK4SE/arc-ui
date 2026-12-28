/** Words under the creatures never cover each other; and what goes in which hand. */
import test from "node:test";
import assert from "node:assert/strict";
const { laneFor } = await import("../scripts/words.mjs");
const { inPlace } = await import("../scripts/layout.mjs");

test("a word goes under the ones that are in its place", () => {
  const box = { x: 0, y: 0, w: 100, h: 30 };
  assert.equal(laneFor(box, []), 0);
  assert.equal(laneFor(box, [{ x: 200, y: 0, w: 50, h: 30 }]), 0, "beside it");
  assert.equal(laneFor(box, [{ x: 90, y: 0, w: 100, h: 30 }]), 30, "its neighbour's");
  assert.equal(
    laneFor(box, [
      { x: 50, y: 28, w: 100, h: 30 },
      { x: 0, y: 0, w: 100, h: 30 }
    ]),
    58
  );
});
test("however many come at once, no two touch", () => {
  const live = [];
  for (let n = 0; n < 40; n++) {
    const box = { x: (n * 37) % 160, y: (n % 3) * 10, w: 90, h: 24 };
    live.push({ ...box, y: laneFor(box, live) });
  }
  for (const [n, a] of live.entries())
    for (const b of live.slice(n + 1))
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
});
test("each hand takes its own, and what needs both is alone", () => {
  const item = (id, two = false) => ({ id, system: { properties: new Set(two ? ["two"] : []) } }),
    items = new Map([item("sword"), item("shield"), item("axe", true)].map(i => [i.id, i])),
    actor = { items },
    put = (ids, id, at) => inPlace(actor, ids, items.get(id), at);
  assert.deepEqual(put(["sword"], "shield", 1), ["sword", "shield"]);
  assert.deepEqual(put(["sword", "shield"], "shield", 0), ["shield"], "one thing is not in two hands");
  assert.deepEqual(put(["sword", "shield"], "axe", 1), ["axe"]);
  assert.deepEqual(put(["axe"], "sword", 1), ["sword"]);
});

test("upwards the lanes go the other way", () => {
  const word = y => ({ x: 0, y, w: 40, h: 10 });
  assert.equal(laneFor(word(100), [word(100)], true), 90);
  assert.equal(laneFor(word(100), [word(100), word(90)], true), 80);
  assert.equal(laneFor(word(100), [], true), 100);
});
test("each kind of word can be switched off, and a plain hit without its die says nothing", async () => {
  const { wanted, lineOf } = await import("../scripts/words.mjs"),
    { SETTINGS } = await import("../scripts/settings.mjs"),
    before = globalThis.game;
  const off = new Set(["wordSaves"]);
  globalThis.game = { ...before, settings: { get: (_, key) => !off.has(key) } };
  try {
    assert.equal(wanted({ kind: "save" }), false);
    assert.equal(wanted({ kind: "attack" }), true);
    assert.equal(wanted({}), true, "from an older core");
  } finally {
    globalThis.game = before;
  }
  assert.equal(lineOf({ text: "", roll: 17 }, true), "17");
  assert.equal(lineOf({ text: "", roll: 17 }, false), "");
  assert.equal(lineOf({ text: "Miss", roll: 9 }, true), "9  Miss");
  assert.equal(Object.values(SETTINGS).filter(s => s.group === "What they tell").length, 11);
});
test("the picture of a drawn cursor is found in its style", async () => {
  const { imageOf } = await import("../scripts/own-pictures.mjs");
  assert.equal(
    imageOf("url(\"data:image/svg+xml,%3Csvg xmlns='x'%3E\") 3 2, default"),
    "data:image/svg+xml,%3Csvg xmlns='x'%3E"
  );
  assert.equal(imageOf("pointer"), null);
  assert.equal(imageOf(false), null);
});
test("a page in the background draws no words, and the view goes to where a token really is", async () => {
  const { asleep } = await import("../scripts/words.mjs"),
    { endOf } = await import("../scripts/camera.mjs");
  assert.equal(asleep({ lastTime: 1000 }, 1300), false, "a slow page is still a page");
  assert.equal(asleep({ lastTime: 1000 }, 9000), true);
  const before = globalThis.canvas;
  globalThis.canvas = { grid: { size: 100 } };
  try {
    const walking = { x: 0, y: 0, width: 1, height: 1, _source: { x: 600, y: 200 } };
    assert.deepEqual(endOf(walking), { x: 650, y: 250 });
  } finally {
    globalThis.canvas = before;
  }
});
