/** The bar and ARC: what happens when it is missing, too old, or speaks another version. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
globalThis.game = { modules: new Map(), settings: { get: () => null } };
const { join, NEEDS, CONTRACT } = await import("../scripts/core.mjs");

const core = (more = {}) => ({
  ...Object.fromEntries(NEEDS.map(name => [name, () => null])),
  register: info => (info.contract === 1 ? { ok: true, contract: 1 } : { ok: false, contract: 1, why: "another time" }),
  ...more
});
test("without ARC it stays away and says why", () => {
  assert.match(join(undefined).why, /not active/);
});
test("an ARC from before the agreement", () => {
  assert.match(join(core({ register: undefined })).why, /0\.1\.0/);
});
test("one that lost a call the bar needs", () => {
  assert.match(join(core({ pick: undefined, use: undefined })).why, /lacks use, pick/);
});
test("it registers with its settings window", () => {
  let said = null;
  assert.equal(join(core({ register: info => ((said = info), { ok: true }) })).ok, true);
  assert.deepEqual([said.id, said.contract, typeof said.open], ["arc-ui", CONTRACT, "function"]);
});
test("the real ARC, when it is installed beside this folder", async t => {
  const { access } = await import("node:fs/promises"),
    there = new URL("../../arc-core/scripts/ui/interfaces.mjs", import.meta.url);
  if (
    !(await access(there).then(
      () => true,
      () => false
    ))
  )
    return t.skip("not here");
  const { CONTRACT: promised, CONTRACT_VERSION } = await import(there.href);
  assert.equal(CONTRACT_VERSION, CONTRACT);
  assert.deepEqual(
    NEEDS.filter(name => !promised.calls.includes(name)),
    []
  );
});

test("a panel gets smaller only when the window is too narrow, and never less than half", async () => {
  const { fitting } = await import("../scripts/size.mjs");
  assert.deepEqual(
    [fitting(1, 900, 1200), fitting(1, 1000, 800), fitting(1.2, 1200, 600), fitting(1, 1000, 200)],
    [1, 0.8, 0.6, 0.5]
  );
});
