/**
 * The agreement with ARC. The bar asks for nothing else than its public door, `api.ui`, and says at the start
 * that it is there. Without ARC, or with one that speaks another version, the bar stays away and says why.
 */
import { ID, arc } from "./shared.mjs";
import { SettingsPanel } from "./settings-panel.mjs";
import { rollSave } from "./roll-window.mjs";

/** The version of the agreement this bar was written for. */
export const CONTRACT = 1;
/** What the bar calls. */
export const NEEDS = [
  "state",
  "use",
  "pick",
  "cancel",
  "attacks",
  "attack",
  "readyAt",
  "issues",
  "dash",
  "disengage",
  "dodge",
  "hide",
  "search",
  "action",
  "climbs",
  "climb",
  "knockOut",
  "actOn",
  "unarmed",
  "ammunition",
  "lights",
  "light",
  "watch",
  "hands",
  "settleCheck"
];

/** @returns {{ok: boolean, why?: string}} */
export function join(core = arc()) {
  if (!core) return { ok: false, why: "it draws the interface of ARC, which is not active in this world." };
  if (!core.register) return { ok: false, why: "it needs ARC – CORE 0.1.0 or later." };
  const missing = NEEDS.filter(name => typeof core[name] !== "function");
  if (missing.length) return { ok: false, why: `this ARC lacks ${missing.join(", ")}. It needs 0.1.0 or later.` };
  return core.register({
    id: ID,
    title: "ARC – UI",
    contract: CONTRACT,
    open: () => SettingsPanel.open(),
    rollSave
  });
}
