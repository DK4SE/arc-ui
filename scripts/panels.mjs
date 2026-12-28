/** The panels that open from the bar: dice, conditions, hit points and weapon sets. */
import { ID, esc, icon, setting, signed, safely } from "./shared.mjs";
import { popover, closePopover } from "./popover.mjs";
import {
  SETS,
  SUMMONED,
  hold,
  holdable,
  inPlace,
  isTwoHanded,
  setsOf,
  saveSets,
  withItem,
  layoutOf
} from "./layout.mjs";
import { copiesOf, copy, forget, useCopy } from "./arrangements.mjs";
import { CHECK, request } from "./roll-window.mjs";

const numberOf = v => Number(v?.value ?? v) || 0;
const PROFICIENT = { 0.5: "adjust", 1: "check", 2: "check-double" };

/** Every d20 on the sheet. Hold dnd5e's own keys for Advantage, Disadvantage or no window. */
export function dice(anchor, actor) {
  const { abilities = {}, skills = {}, attributes = {} } = actor.system,
    names = CONFIG.DND5E;
  const ability = ([k, a]) => `<tr><th title="${esc(names.abilities[k]?.label)}">${esc(k.toUpperCase())}</th>
      <td><button type="button" data-check="${k}">${signed(a.mod ?? 0)}</button></td>
      <td><button type="button" data-save="${k}">${signed(numberOf(a.save))}${a.proficient ? icon("check") : ""}</button></td></tr>`;
  const skill = ([k, s]) =>
    `<button type="button" data-skill="${k}">${s.value ? icon(PROFICIENT[s.value] ?? "check") : "<i></i>"}<span>${esc(names.skills[k]?.label ?? k)}</span><b>${signed(s.total ?? 0)}</b></button>`;
  const passive = ["prc", "inv", "ins"]
    .filter(k => Number.isFinite(skills[k]?.passive))
    .map(k => `${names.skills[k]?.label ?? k} <b>${skills[k].passive}</b>`);
  const dc = Number(attributes.spell?.dc) || 0,
    casts = [...(actor.items ?? [])].some(i => i.type === "spell"),
    known = [
      dc && casts ? `Spell save DC <b>${dc}</b>` : "",
      passive.length ? `Passive ${passive.join(", ")}` : ""
    ].filter(Boolean);
  const dying = attributes.death && (attributes.hp?.value ?? 1) <= 0;
  const html = `<div class="dice"><table><thead><tr><th></th><th>Check</th><th>Save</th></tr></thead><tbody>${Object.entries(
    abilities
  )
    .map(ability)
    .join("")}</tbody></table>
    <div class="skills">${Object.entries(skills)
      .sort(([a], [b]) => (names.skills[a]?.label ?? a).localeCompare(names.skills[b]?.label ?? b))
      .map(skill)
      .join("")}</div></div>
    ${known.length ? `<p class="known">${known.join(" · ")}</p>` : ""}
    <footer><button type="button" data-roll="initiative">${icon("dice-d20")} Initiative</button>
      <button type="button" data-roll="concentration">${icon("brain")} Concentration${attributes.concentration?.save === undefined ? "" : ` ${signed(numberOf(attributes.concentration.save))}`}</button>
      ${dying ? `<button type="button" data-roll="death">${icon("skull")} Death save</button>` : ""}
      ${game.user.isGM ? `<button type="button" data-roll="ask">${icon("comment-dots")} Ask for a roll</button>` : ""}</footer>`;
  popover(anchor, html, {
    kind: "wide",
    pick: ({ dataset: d }, event) => {
      if (d.roll === "ask") return !!askFor(anchor);
      safely("Rolling", () => {
        if (d.check) return actor.rollAbilityCheck({ ability: d.check, event });
        if (d.save) return actor.rollSavingThrow({ ability: d.save, event });
        if (d.skill) return actor.rollSkill({ skill: d.skill, event });
        return ROLLS[d.roll]?.(actor, event);
      });
    }
  });
}
/** In ARC's menu of a creature: ask its player for a roll. */
export function joinMenu() {
  Hooks.on("arc-core.menu", (kind, entries, { target }) => {
    if (!game.user.isGM || !target?.actor || !target.object) return;
    const spot = canvas.clientCoordinatesFromCanvas(target.object.center),
      anchor = Object.assign(document.createElement("i"), {
        getBoundingClientRect: () => ({ top: spot.y, bottom: spot.y, left: spot.x, width: 0 })
      }),
      at = entries.findIndex(e => e.label === "Conditions…");
    entries.splice(at < 0 ? entries.length : at, 0, {
      label: "Ask for a roll…",
      icon: "dice-d20",
      run: () => askFor(anchor, target.actor)
    });
  });
}
/** The GM asks the players for a roll. `one`: only this creature. */
function askFor(anchor, one = null) {
  const names = CONFIG.DND5E,
    sorted = list => Object.entries(list).sort(([, a], [, b]) => a.label.localeCompare(b.label)),
    options = (kind, list) =>
      list.map(([id, { label }]) => `<option value="${kind}:${id}">${esc(label)}</option>`).join("");
  const chosen = [...new Set((canvas.tokens?.controlled ?? []).map(t => t.actor).filter(Boolean))],
    party = [
      ...new Set(
        [
          ...[...(game.actors.party?.system.members ?? [])].map(m => m.actor ?? m),
          ...[...(canvas.scene?.tokens ?? [])]
            .map(t => t.actor)
            .filter(a => a?.type === "character" && a.hasPlayerOwner)
        ].filter(Boolean)
      )
    ];
  const to = one
    ? `<button type="button" data-to="one">${icon("comment-dots")} Ask ${esc(one.name)}</button>`
    : `<button type="button" data-to="party" ${party.length ? "" : "disabled"}>${icon("users")} The party (${party.length})</button>
      <button type="button" data-to="chosen" ${chosen.length ? "" : "disabled"}>${icon("crosshairs")} Selected tokens (${chosen.length})</button>`;
  const html = `<h4>Ask for a roll</h4><div class="asking">
    <label>Roll <select name="what"><optgroup label="Skill">${options("skill", sorted(names.skills))}</optgroup><optgroup label="Saving throw">${options("save", Object.entries(names.abilities))}</optgroup><optgroup label="Ability check">${options(CHECK, Object.entries(names.abilities))}</optgroup></select></label>
    <label>Difficulty Class <input type="number" name="dc" min="1" max="40" placeholder="Leave empty to keep it to yourself"></label></div>
    <footer>${to}</footer>`;
  const box = popover(anchor, html, {
    next: true,
    pick: button => {
      const [kind, id] = box.querySelector("[name=what]").value.split(":"),
        dc = parseInt(box.querySelector("[name=dc]").value, 10);
      safely("Asking for a roll", () => request({ one: [one], party, chosen }[button.dataset.to], { kind, id, dc }));
    }
  });
  return box;
}
const ROLLS = {
  initiative: (actor, event) => actor.rollInitiativeDialog({ event }),
  death: (actor, event) => actor.rollDeathSave({ event }),
  concentration: (actor, event) => actor.rollConcentration({ event })
};

/** Conditions to turn on and off. */
export function conditions(anchor, actor) {
  const all = Object.entries(CONFIG.statusEffects)
    .map(([k, s]) => ({
      id: s.id ?? k,
      name: game.i18n.localize(s.name ?? s.label ?? k),
      img: s.img ?? s.icon,
      hud: s.hud
    }))
    .filter(s => s.img && s.hud !== false)
    .sort((a, b) => a.name.localeCompare(b.name));
  const html = `<div class="conditions">${all
    .map(
      s =>
        `<button type="button" data-status="${esc(s.id)}" aria-pressed="${actor.statuses.has(s.id)}"><img src="${esc(s.img)}" alt=""><span>${esc(s.name)}</span></button>`
    )
    .join("")}</div>`;
  popover(anchor, html, {
    kind: "wide",
    pick: async button => {
      await safely("Condition", () => actor.toggleStatusEffect(button.dataset.status));
      button.setAttribute("aria-pressed", String(actor.statuses.has(button.dataset.status)));
      return true;
    }
  });
}

/** "-7" is damage and "+5" is healing: what the Hit Points lose, or null for anything else. */
export function lossIn(text) {
  const [, sign, n] = /^\s*([+\-−])\s*(\d{1,4})\s*$/.exec(text) ?? [];
  return Number(n) > 0 ? (sign === "+" ? -Number(n) : Number(n)) : null;
}
/** Damage, healing and temporary hit points by hand. */
export function hitPoints(anchor, actor) {
  const hp = actor.system.attributes.hp,
    html = `<div class="health"><input type="text" inputmode="numeric" maxlength="6" class="amount" aria-label="How many" placeholder="-7" data-tooltip="Type -7 or +5 and press Enter">
    <button type="button" data-hp="damage">${icon("burst")} Damage</button>
    <button type="button" data-hp="heal">${icon("heart")} Heal</button>
    <button type="button" data-hp="temp">${icon("shield-heart")} Temporary</button></div>
    ${game.user.isGM ? `<div class="health"><button type="button" data-hp="full">${icon("heart-circle-plus")} Heal it all</button><button type="button" data-hp="none">${icon("skull")} Down to 0</button></div>` : ""}`;
  const box = popover(anchor, html, {
    pick: button =>
      safely("Hit Points", async () => {
        const max = hp.effectiveMax ?? hp.max ?? 0,
          whole = { full: (hp.value ?? 0) - max, none: (hp.value ?? 0) + (hp.temp ?? 0) }[button.dataset.hp];
        if (whole !== undefined) {
          if (whole) await actor.applyDamage(whole);
          return false;
        }
        const { value } = box.querySelector("input"),
          n = Math.abs(lossIn(value) ?? Math.trunc(Number(value)));
        if (!(n > 0)) return true;
        if (button.dataset.hp === "temp")
          // Temporary Hit Points do not add up.
          await actor.update({ "system.attributes.hp.temp": Math.max(n, hp.temp ?? 0) });
        else await actor.applyDamage(button.dataset.hp === "heal" ? -n : n);
        return false;
      })
  });
  box?.querySelector("input").addEventListener("keydown", event => {
    event.stopPropagation();
    const loss = lossIn(event.target.value);
    if (event.key === "Escape") return closePopover();
    if (event.key !== "Enter" || loss === null) return;
    closePopover();
    safely("Hit Points", () => actor.applyDamage(loss));
  });
}

/** The weapon sets, and everything that can go in one. `marked`: where a click on a weapon puts it. */
export function setsPanel(anchor, actor, marked = null, next = false) {
  const sets = setsOf(actor);
  marked ??= sets.active === SUMMONED ? 0 : sets.active;
  const items = actor.items.filter(i => holdable(i) && !sets.summoned.includes(i.id)),
    face = item => `<img src="${esc(item.img)}" alt="" draggable="false">`;
  const slot = (n, at) => {
    const ids = sets.list[n].map(id => actor.items.get(id)).filter(Boolean),
      both = isTwoHanded(ids[0]),
      item = both ? ids[0] : ids[at],
      name = `${at ? "Off hand" : "Main hand"}: ${item?.name ?? "empty"}`;
    return `<button type="button" class="hold ${both && at ? "second" : ""}" data-slot="${n}.${at}" ${item ? `data-item="${item.id}" draggable="true"` : ""} data-tooltip="${esc(name)}" aria-label="${esc(name)}">${item ? face(item) : ""}${both && at ? "<em>2H</em>" : ""}</button>`;
  };
  const row = (ids, n) =>
    `<div class="set-row ${n === marked ? "marked" : ""}"><button type="button" data-mark="${n}" aria-pressed="${n === marked}">Set ${n + 1}</button>${slot(n, 0)}${slot(n, 1)}
      <button type="button" data-hold="${n}" ${n === sets.active || !ids.length ? "disabled" : ""}>${n === sets.active ? "In hand" : "Hold"}</button>
      <button type="button" data-empty="${n}" ${ids.length ? "" : "disabled"} aria-label="Empty set ${n + 1}">${icon("trash")}</button></div>`;
  const count = sets.list.length,
    // The GM may have decided how many there are.
    free = setting("table")?.setCount === undefined,
    size = (step, name, label) =>
      `<button type="button" data-size="${count + step}" ${free && count + step >= SETS.min && count + step <= SETS.max ? "" : "disabled"} data-tooltip="${label}" aria-label="${label}">${icon(name)}</button>`;
  const html = `<header><h4>Weapon sets</h4>${size(-1, "minus", "One set fewer. What is in it is kept")}<b>${count}</b>${size(1, "plus", "One set more")}</header>${sets.list.map(row).join("")}
    <div class="shelf">${
      items
        .map(
          i =>
            `<button type="button" class="hold" data-item="${i.id}" data-add draggable="true" data-tooltip="${esc(i.name)}" aria-label="${esc(i.name)}">${face(i)}</button>`
        )
        .join("") || "<p>No weapons or shields.</p>"
    }</div><p>Drag a weapon to a hand, or click it: it goes to the marked set. Drag it back here to take it out.</p>`;
  const again = (n = marked) => setsPanel(anchor, actor, n, true);
  /** What is in the set in use is held at once. */
  const change = (n, ids) =>
    safely("Weapon set", async () => {
      const before = sets.list.flat();
      sets.list[n] = ids;
      await (n === sets.active ? hold(actor, sets, n, before) : saveSets(actor, sets));
      again(n);
    });
  const box = popover(anchor, html, {
    kind: "arms",
    next,
    pick: async ({ dataset: d }) => {
      if (d.size) {
        await game.settings.set(ID, "setCount", Number(d.size));
        again(Math.min(marked, Number(d.size) - 1));
      } else if (d.mark) again(Number(d.mark));
      else if (d.slot) again(Number(d.slot[0]));
      else if (d.empty) await change(Number(d.empty), []);
      else if (d.hold) {
        await safely("Weapon set", () => hold(actor, sets, Number(d.hold)));
        again();
      } else if ("add" in d) {
        const ids = withItem(actor, sets.list[marked], actor.items.get(d.item));
        if (ids) await change(marked, ids);
      }
      return true;
    }
  });
  if (!box) return;
  let dragged = null;
  box.addEventListener("dragstart", event => {
    const from = event.target.closest("[data-item]");
    if (!from) return;
    dragged = { id: from.dataset.item, slot: from.dataset.slot ?? null };
    event.dataTransfer.setData("text/plain", dragged.id);
  });
  box.addEventListener("dragover", event => event.target.closest("[data-slot], .shelf") && event.preventDefault());
  box.addEventListener("drop", event => {
    event.preventDefault();
    event.stopPropagation();
    const item = actor.items.get(dragged?.id),
      to = event.target.closest("[data-slot]")?.dataset.slot;
    if (!item) return;
    if (to) return void change(Number(to[0]), inPlace(actor, sets.list[Number(to[0])], item, Number(to[2])));
    if (!dragged.slot || !event.target.closest(".shelf")) return;
    const n = Number(dragged.slot[0]);
    change(
      n,
      sets.list[n].filter(id => id !== item.id)
    );
  });
}

/** The Custom tab as it was: kept by name on the creature. */
export function copies(anchor, actor, next = false) {
  const kept = copiesOf(actor),
    again = () => copies(anchor, actor, true);
  const html = `<h4>Copies of the Custom tab</h4><div class="list">${
    kept
      .map(
        ({ name }, n) =>
          `<div class="kept"><button type="button" data-use="${n}">${icon("table-cells")}<span>${esc(name)}</span></button><button type="button" data-drop="${n}" aria-label="Delete ${esc(name)}">${icon("trash")}</button></div>`
      )
      .join("") || "<p>None yet.</p>"
  }</div><div class="health"><input type="text" maxlength="40" placeholder="Name" aria-label="Name of the copy"><button type="button" data-keep>${icon("floppy-disk")} Keep the tab as it is</button></div>`;
  const box = popover(anchor, html, {
    next,
    pick: async ({ dataset: d }) => {
      if (d.use) return void safely("Custom", () => useCopy(actor, kept[Number(d.use)].name));
      const name = d.drop ? kept[Number(d.drop)].name : box.querySelector("input").value.trim();
      if (!name) return !!ui.notifications.warn("Give the copy a name first.") || true;
      await safely("Custom", () => (d.drop ? forget(actor, name) : copy(actor, name, layoutOf(actor))));
      again();
      return true;
    }
  });
}
