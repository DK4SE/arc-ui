/** What a button on the bar does: attacks, spells with their level, macros, and the menu of a right click. */
import { ROMAN, arc, setting, esc, icon, safely } from "./shared.mjs";
import { slots, slotsFor, picture } from "./entries.mjs";
import { popover } from "./popover.mjs";
import * as layout from "./layout.mjs";
import { chooseAmmo } from "./quiver.mjs";

export async function use(anchor, entry, token) {
  const { activity, macro, mode, level, lamp } = entry;
  if (entry.run) return entry.run();
  if (lamp) return arc().light(token, lamp.item);
  if (entry.item) return entry.item.sheet.render(true);
  if (macro) return macro.execute({ actor: token.actor, token: token.object });
  // The same button again puts the action away.
  const aiming = arc().state(token).aiming?.activity;
  if (aiming && (aiming.uuid === activity.uuid || entry.parts?.some(a => a.uuid === aiming.uuid)))
    return arc().cancel();
  if (entry.parts) return choosePart(anchor, entry);
  if (level !== null && level !== undefined && setting("quickCast")) return cast(anchor, entry, activity);
  return arc().use(activity, mode, level === null || level === undefined ? {} : THEIR_WINDOW);
}
/** The one creature that is targeted on the map, when there is exactly one and it still stands. */
function targeted(token) {
  const [only, ...others] = [...(game.user.targets ?? [])].map(t => t.document ?? t);
  if (!only?.actor || others.length || only === token) return null;
  return only.actor.statuses?.has("dead") || only.actor.system.attributes?.hp?.value === 0 ? null : only;
}
/** The attack of the thing in this hand. An empty hand, or one with a shield, leaves it to the other. */
export const attackOf = (attacks, ids, id) => {
  const by = i => attacks.find(a => a.activity.item.id === i && a.mode !== "thrown");
  return by(id) ?? ids.map(by).find(Boolean) ?? null;
};
/** A click on what is held: at the creature that is targeted, or else at the one that is clicked next. */
export async function strikeWith(anchor, token, ids, id) {
  const found = attackOf(arc().attacks(token.actor), ids, id);
  if (!found) return ui.notifications.warn("There is nothing in this set to attack with.");
  const { activity, mode } = found,
    foe = arc().state(token).aiming ? null : targeted(token);
  return foe ? arc().attack(token, foe, activity) : use(anchor, { activity, mode }, token);
}
/** dnd5e's own window asks for the level. */
const THEIR_WINDOW = { arc: { window: true } };

function choosePart(anchor, entry) {
  const html = `<h4>${esc(entry.name)}</h4><div class="list">${entry.parts
    .map(
      (a, n) =>
        `<button type="button" data-part="${n}"><img src="${esc(picture(a))}" alt=""><span>${esc(a.name)}</span></button>`
    )
    .join("")}</div>`;
  popover(anchor, html, {
    pick: async button => {
      const activity = entry.parts[Number(button.dataset.part)];
      if (!setting("quickCast")) return void safely(entry.name, () => arc().use(activity, undefined, THEIR_WINDOW));
      return safely(entry.name, () => cast(anchor, entry, activity, { next: true }));
    }
  });
}

/** Does a higher slot do more? The spell says so itself, or its dice do. */
export const gains = ({ system }) =>
  /higher[- ]level(?: spell)? slot|at higher levels|slot of (?:level )?\d\w* (?:level )?or higher/i.test(
    system.description?.value ?? ""
  ) ||
  [...(system.activities ?? [])].some(a =>
    [...(a.damage?.parts ?? []), a.healing].some(
      part => part?.scaling?.mode && (part.scaling.number > 0 || part.scaling.formula)
    )
  );
/** Casts at once when there is nothing to decide. Returns true when it asked something. */
function cast(anchor, entry, activity, { next = false, always = false } = {}) {
  const { item, actor } = activity,
    go = usage => void safely(entry.name, () => arc().use(activity, undefined, { ...usage, arc: { quick: true } }));
  // The later parts of a spell that is there already take no slot, and end nothing.
  const later = arc().goesOn?.(activity),
    held = entry.concentration && (!later || later.begins) ? [...(actor.concentration?.effects ?? [])][0] : null,
    paid = !!activity.requiresSpellSlot && !later,
    open = paid ? slotsFor(actor, item) : [],
    levels = activity.canScale === false ? open.slice(0, 1) : open,
    ritual = paid && entry.ritual && !game.combat?.started;
  if (!held && !always && !ritual && levels.length <= 1) {
    go(levels[0] ? { spell: { slot: levels[0].key } } : {});
    return false;
  }
  // Every level of it, the empty ones too: what is not there says why.
  const shown = activity.canScale === false ? levels : slots(actor).filter(s => s.level >= item.system.level),
    more = gains(item),
    gems = s =>
      Array.from({ length: Math.min(s.max, 6) }, (_, n) => `<i class="${n < s.value ? "on" : ""}"></i>`).join(""),
    button = s =>
      `<button type="button" data-slot="${s.key}" class="${s.pact ? "pact" : ""}" ${s.value ? "" : 'disabled data-tooltip="No slot of this level left"'} aria-label="${s.pact ? "Pact Magic, level" : "Level"} ${s.level}: ${s.value} of ${s.max} slots"><b>${ROMAN[s.level] ?? s.level}</b><span>${gems(s)}</span><small>${s.pact ? "Pact" : s.level === item.system.level ? "Base" : more ? `+${s.level - item.system.level}` : "Same"}</small></button>`;
  const html = `<h4>${esc(entry.name)}</h4>
    ${held ? `<p class="warn">${icon("link-slash")} Ends ${esc(held.name)}.</p>` : ""}
    <div class="slots-row">${paid ? shown.map(button).join("") : `<button type="button" data-slot=""><b>Cast</b></button>`}
    ${ritual ? `<button type="button" data-ritual><b>Ritual</b><small>no slot</small></button>` : ""}</div>`;
  popover(anchor, html, {
    next,
    kind: "drawer",
    pick: ({ dataset: d }) => {
      if ("ritual" in d) go({ consume: { spellSlot: false } });
      else go(d.slot ? { spell: { slot: d.slot } } : {});
    }
  });
  return true;
}

/** Right click. `at`: its place on the arranged bar, or null. */
export function menu(anchor, entry, { actor, list, at, size }) {
  const { activity, macro } = entry,
    spell = activity && entry.level > 0 && !entry.parts,
    options = [
      spell && ["levels", "wand-sparkles", "Choose the level"],
      entry.ammo && ["ammo", "bow-arrow", "Ammunition"],
      entry.strike && ["strike", "khanda", "Attack with it"],
      activity && ["window", "sliders", "Use with dnd5e's window"],
      activity && ["plain", "hand", "Use without automation"],
      at === null
        ? !list.includes(entry.key) && ["add", "thumbtack", "Add to Custom"]
        : ["remove", "xmark", "Take off Custom"],
      activity?.item && game.user.isGM && ["rules", "gears", "ARC's rules for it"],
      !entry.run && ["open", "up-right-from-square", macro ? "Edit the macro" : "Open"]
    ].filter(Boolean);
  // Hands count at any time; the rest only while there is a turn to spend.
  const said = activity ? [arc().hands(activity), ...(game.combat?.started ? arc().issues(activity) : [])] : [],
    against = [...new Set(said.filter(Boolean))].slice(0, 4),
    why = against.length ? `<ul class="against">${against.map(text => `<li>${esc(text)}</li>`).join("")}</ul>` : "";
  const html = `<h4>${esc(entry.name)}</h4>${why}<div class="list">${options
    .map(([id, i, label]) => `<button type="button" data-do="${id}">${icon(i)}<span>${label}</span></button>`)
    .join("")}</div>`;
  const run = {
    levels: () => cast(anchor, entry, activity, { next: true, always: true }),
    ammo: () => {
      chooseAmmo(anchor, entry, { next: true });
      return true;
    },
    strike: () => void arc().use(entry.strike),
    // dnd5e alone, with its own buttons on the card.
    plain: () => void activity.use({ arc: { plain: true } }),
    window: () => void arc().use(activity, entry.mode, THEIR_WINDOW),
    rules: () => void game.modules.get("arc-core").api.edit(activity.item),
    add: () => void layout.add(actor, list, entry.key, size),
    remove: () => void layout.remove(actor, list, at),
    open: () => void (macro ?? entry.item ?? entry.lamp?.item ?? activity.item).sheet.render(true)
  };
  popover(anchor, html, { next: true, pick: button => safely(entry.name, () => run[button.dataset.do]()) });
}
