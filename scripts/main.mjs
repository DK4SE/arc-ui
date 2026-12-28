/** ARC – UI: the action bar, the party and the turn order. Everything it does goes through ARC's public API. */
import { ID, setting } from "./shared.mjs";
import { join } from "./core.mjs";
import { registerSettings } from "./settings.mjs";
import { applyTheme } from "./themes.mjs";
import { SettingsPanel } from "./settings-panel.mjs";
import { createBar, drawBar, pressSlot, pressCustom, endTurn, pressDeed, pressLamp, changeSet } from "./bar.mjs";
import { DEEDS } from "./deeds.mjs";
import { createParty, drawParty, raiseHand } from "./party.mjs";
import { createStrip, drawStrip, leaveCombat } from "./strip.mjs";
import { followSteps, followTurn, selectTurn } from "./camera.mjs";
import { registerMotion } from "./motion.mjs";
import { registerFlash } from "./flash.mjs";
import { registerKeepsakes } from "./keepsake.mjs";
import { applyCursors } from "./own-pictures.mjs";
import { takeStart } from "./arrangements.mjs";
import { api } from "./extend.mjs";
import { watchPopover } from "./popover.mjs";
import { registerRequests } from "./roll-window.mjs";
import { registerWords } from "./words.mjs";
import { drawInitiative, registerInitiative } from "./initiative.mjs";
import { registerWaiting } from "./waiting.mjs";
import { joinMenu } from "./panels.mjs";
import { createPlate, drawPlate, hovering } from "./plate.mjs";
import { makeRoom } from "./size.mjs";

const WHEN_TO_DRAW = [
  `${ID}.refresh`,
  "arc-core.state",
  "controlToken",
  "targetToken",
  "canvasReady",
  ...["Actor", "Item", "ActiveEffect", "Token", "Combat", "Combatant"].flatMap(name => [
    `create${name}`,
    `update${name}`,
    `delete${name}`
  ]),
  "combatStart",
  "updateWall",
  // Hands go up and down, and players come and go.
  "updateUser",
  "userConnected",
  // A torch burns down.
  "updateWorldTime",
  // The chat box moves with it.
  "collapseSidebar"
];
const CUSTOM_KEYS = 12;
let ready = false,
  queued = false;

Hooks.once("init", () => {
  registerSettings(refresh, SettingsPanel);
  const own = game.modules.get(ID);
  if (own) own.api = api;
  for (let n = 1; n <= 10; n++)
    game.keybindings.register(ID, `slot${n}`, {
      name: `Bar: button ${n}`,
      editable: [{ key: `Digit${n % 10}`, modifiers: ["Shift"] }],
      onDown: () => pressSlot(n - 1)
    });
  for (let n = 1; n <= CUSTOM_KEYS; n++)
    game.keybindings.register(ID, `custom${n}`, {
      name: `Custom tab: button ${n}`,
      editable: [],
      onDown: () => pressCustom(n - 1)
    });
  const shortcut = (id, name, key, onDown) =>
    game.keybindings.register(ID, id, { name, editable: key ? [{ key, modifiers: ["Shift"] }] : [], onDown });
  for (const [id, { label, key }] of Object.entries(DEEDS)) shortcut(id, label, key, () => pressDeed(id));
  shortcut("light", "Light a torch, or put it out", "KeyP", () => pressLamp());
  shortcut("nextSet", "Next weapon set", "KeyX", () => changeSet(1));
  shortcut("previousSet", "Previous weapon set", "KeyZ", () => changeSet(-1));
  shortcut("showBar", "Show or hide the action bar", "KeyV", () => {
    if (!ready) return false;
    game.settings.set(ID, "show", !setting("show"));
    return true;
  });
  shortcut("hand", "Raise or lower your hand", null, () => (raiseHand(), true));
  shortcut("endTurn", "End your turn", null, () => endTurn());
});
// Other modules have put their own kind of token in place by now, and nothing is drawn yet.
Hooks.once("setup", registerMotion);
Hooks.once("ready", () => {
  const met = join();
  if (!met.ok) return void (game.user.isGM && ui.notifications.error(`ARC – UI: ${met.why}`, { permanent: true }));
  applyTheme();
  createBar();
  createParty();
  createStrip();
  createPlate();
  watchPopover();
  registerRequests();
  registerWords();
  registerInitiative();
  registerWaiting();
  joinMenu();
  registerFlash();
  registerKeepsakes();
  Hooks.on("hoverToken", hovering);
  Hooks.on("updateCombat", followTurn);
  Hooks.on("updateCombat", selectTurn);
  Hooks.on("combatStart", combat => setTimeout(() => selectTurn(combat, { turn: 0 }), 0));
  Hooks.on("updateCombatant", leaveCombat);
  Hooks.on("moveToken", followSteps);
  for (const hook of WHEN_TO_DRAW) Hooks.on(hook, refresh);
  window.addEventListener("resize", refresh);
  ready = true;
  refresh();
  takeStart().catch(err => console.warn(`${ID} | the arrangement of the table`, err));
});
/** Many changes arrive together: draw once. A panel that fails does not take the others with it. */
function refresh() {
  if (queued || !ready) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    document.body.classList.toggle("arc-carved", setting("look") === "carved");
    document.body.classList.toggle("arc-cursors", setting("cursors"));
    applyCursors();
    document.body.classList.toggle("arc-no-calendar", setting("hideCalendar") && !!game.combat?.started);
    for (const draw of [drawBar, drawParty, drawStrip, drawPlate, drawInitiative, makeRoom])
      try {
        draw();
      } catch (err) {
        console.error(`${ID} | ${draw.name}`, err);
      }
  }, 50);
}
