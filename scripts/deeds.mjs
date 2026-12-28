/** What every creature can do without an item: the buttons at the head of the bar, and their keys. */
import { ID, arc, setting, esc, icon, safely } from "./shared.mjs";
import { popover } from "./popover.mjs";
import { pictureOf } from "./own-pictures.mjs";

/**
 * `key`: with Shift, and only the ones that Foundry and dnd5e leave alone. `fight`: means nothing outside one.
 * `on`: done to someone, who is chosen on the map. `art`: Foundry's own picture, for the painted icons.
 */
export const DEEDS = {
  dash: { icon: "person-running", art: "skills/movement/figure-running-gray", label: "Dash", key: "KeyR", fight: true },
  disengage: {
    icon: "person-walking-arrow-right",
    art: "skills/movement/feet-winged-boots-brown",
    label: "Disengage",
    key: "KeyG",
    fight: true
  },
  dodge: {
    icon: "shield-halved",
    art: "skills/melee/shield-block-gray-orange",
    label: "Dodge",
    key: "KeyO",
    fight: true
  },
  ready: { icon: "hourglass-half", art: "tools/navigation/hourglass-yellow", label: "Ready", key: "KeyY", fight: true },
  hide: { icon: "mask", art: "magic/perception/silhouette-stealth-shadow", label: "Hide", key: "KeyI" },
  search: { icon: "eye", art: "tools/navigation/spyglass-telescope-brass", label: "Search", key: "KeyL" },
  help: {
    icon: "handshake-angle",
    art: "skills/social/diplomacy-handshake",
    label: "Help",
    key: "KeyH",
    on: true,
    tells: "On an enemy: your ally's next attack against it has Advantage. On an ally at 0 Hit Points: stabilize"
  },
  unarmed: {
    icon: "hand-fist",
    art: "skills/melee/unarmed-punch-fist",
    label: "Unarmed Strike",
    key: "KeyU",
    tells: "Damage, Grapple or Shove"
  },
  improvised: {
    icon: "chair",
    art: "weapons/misc/bottle-broken",
    label: "Improvised Weapon",
    key: "KeyJ",
    on: true,
    tells: "Hit with whatever is at hand"
  },
  "break-free": {
    icon: "link-slash",
    art: "sundries/survival/cuffs-shackles-steel",
    label: "Escape",
    key: "KeyK",
    tells: "Break free of what holds you"
  }
};
/** The ways of an Unarmed Strike that are actions of ARC. */
const WAYS = {
  grapple: ["hand-back-fist", "Grapple"],
  "shove-prone": ["person-falling", "Shove: Prone"],
  "shove-push": ["arrow-right-from-bracket", "Shove: Push"]
};
const HOLDS = ["grappled", "restrained"];

/** Why it is no use now. Empty when it is. */
export function idle(id, { fight, state, actor }) {
  if (DEEDS[id].fight && !fight) return "Only in a fight";
  if (id === "break-free" && !HOLDS.some(s => actor.statuses?.has(s))) return "Nothing holds you";
  return fight && state.turn && !state.action ? "Your Action is spent" : "";
}
/** Is the map waiting for the target of this one? */
export function waits(id, state) {
  const aimed = state.aiming?.activity?.uuid,
    ids = id === "unarmed" ? Object.keys(WAYS) : [id];
  return !!aimed && ids.some(one => aimed === `arc-core.${one}`);
}
/** "Shift+H". Empty without a key. */
export function keyName(binding) {
  if (!binding?.key) return "";
  return [...(binding.modifiers ?? []), binding.key.replace(/^(?:Key|Digit)/, "")].join("+");
}
/** One of the pictures that come with Foundry, or null when the icons are simple. */
export const picture = art =>
  setting("icons") === "painted" ? `<img class="art" src="icons/${art}.webp" alt="">` : null;
/** One of this person's own comes before both. */
const drawn = (id, art, i) => {
  const own = pictureOf(id);
  return own ? `<img class="art" src="${esc(own)}" alt="">` : (picture(art) ?? icon(i));
};
const keyOf = id => keyName(game.keybindings.get?.(ID, id)?.[0]);

export const deedButtons = data =>
  Object.entries(DEEDS)
    .map(([id, { icon: i, art, label, tells }]) => {
      const why = idle(id, data),
        key = keyOf(id),
        words = `${label}${why ? `. ${why}` : tells ? `. ${tells}` : ""}`,
        look = [why && "late", waits(id, data.state) && "aiming"].filter(Boolean).join(" ");
      return `<button type="button" class="${look}" data-basic="${id}" data-pop="basic-${id}" data-tooltip="${esc(words)}${key ? ` (${esc(key)})` : ""}" aria-label="${esc(words)}">${drawn(id, art, i)}</button>`;
    })
    .join("");

export function doDeed(anchor, id, data) {
  const { token, fight, state } = data,
    deed = DEEDS[id];
  if (deed.fight && !fight) return ui.notifications.info(`${deed.label} is only for a fight.`);
  // The same button again puts the action away.
  if (waits(id, state)) return arc().cancel();
  if (id === "unarmed") return unarmed(anchor, token);
  if (id === "ready") return ready(anchor, token);
  if (deed.on) return arc().actOn(id, token);
  return (arc()[id] ?? (who => arc().action(id, who)))(token);
}
/** With a bow or something to throw there is a question: for whoever comes near, or for a place on the map? */
function ready(anchor, token) {
  const far = arc()
    .attacks(token.actor)
    .filter(a => a.kind !== "attack");
  if (!far.length) return arc().action("ready", token);
  const row = (n, i, label) => `<button type="button" data-n="${n}">${icon(i)}<span>${label}</span></button>`,
    html = `<h4>Ready</h4><div class="list">${row(-1, "hourglass-half", "When an enemy comes within reach")}${far
      .map((a, n) => row(n, "crosshairs", `Watch a place: ${esc(a.name)}`))
      .join("")}</div>`;
  return popover(anchor, html, {
    // Not waited for: the place is chosen first, and this panel is in the way.
    pick: ({ dataset: { n } }) =>
      void safely("Ready", () => (Number(n) < 0 ? arc().action("ready", token) : arc().readyAt(far[n], token)))
  });
}
function unarmed(anchor, token) {
  const strike = arc().unarmed(token.actor),
    row = (way, i, label) => `<button type="button" data-way="${way}">${icon(i)}<span>${label}</span></button>`,
    html = `<h4>Unarmed Strike</h4><div class="list">${strike ? row("damage", "hand-fist", "Damage") : ""}${Object.entries(
      WAYS
    )
      .map(([way, [i, label]]) => row(way, i, label))
      .join("")}</div>${strike ? "" : `<p>The sheet has no Unarmed Strike to deal damage with.</p>`}`;
  popover(anchor, html, {
    pick: ({ dataset: { way } }) =>
      // Not waited for: the target is chosen first, and this panel is in the way.
      void safely("Unarmed Strike", () => (way === "damage" ? arc().use(strike) : arc().actOn(way, token)))
  });
}
