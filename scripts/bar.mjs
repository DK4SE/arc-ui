/** The action bar. One skeleton; each part is written again only when it changed. */
import { ROMAN, ID, arc, setting, esc, icon, rich, fill, percent, gauge, safely } from "./shared.mjs";
import { entries, slots, slotsFor, pools, calling, hasUnprepared } from "./entries.mjs";
import { share, draggable } from "./rods.mjs";
import { tipOf, tellMore } from "./tips.mjs";
import * as layout from "./layout.mjs";
import { fit, sized } from "./size.mjs";
import { closePopover } from "./popover.mjs";
import { faceOf, health, wardOf } from "./portrait.mjs";
import { buttonsOf } from "./extend.mjs";
import { awaited } from "./waiting.mjs";
import { note } from "./flash.mjs";
import { dice, conditions, hitPoints, setsPanel, copies } from "./panels.mjs";
import { use, menu, strikeWith } from "./actions.mjs";
import { popover } from "./popover.mjs";
import { SETTINGS } from "./settings.mjs";
import { SettingsPanel } from "./settings-panel.mjs";
import { DEEDS, deedButtons, doDeed, picture } from "./deeds.mjs";
import { lighting, stateOf } from "./lamps.mjs";
import { watch, peekOver } from "./watchers.mjs";
import { loaded, loadOf, chip, chooseAmmo, loadDropped } from "./quiver.mjs";

const rod = (name, label) =>
  `<div class="rod" data-rod="${name}" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${label}" data-tooltip="Drag to give more room to one side. Double-click: by itself"></div>`;
const SKELETON = `<div class="body"><div class="side"></div><div class="who"></div><div class="sets"></div>
    <div class="main"><div class="crown"><div class="vital"></div><div class="effects"></div></div><div class="alert-place"></div>
      <div class="levels"></div>
      <div class="deck"><div class="common"></div>${rod("common", "Between the common actions and your own")}<div class="slots"></div>${rod("items", "Between your actions and the items")}<div class="goods"></div></div>
      <div class="top"><nav></nav><label class="find" data-tooltip="Search everything">${icon("magnifying-glass")}<input type="search" placeholder="Search" aria-label="Search everything"></label><div class="turn"></div></div>
    </div><div class="tune"></div><div class="finish"></div></div>`;
const COSTS = {
  action: ["circle", "Action"],
  bonus: ["caret-up", "Bonus Action"],
  reaction: ["rotate-left", "Reaction"]
};

let root = null,
  dragging = null;
/** What this person is looking at. `live`: how wide the parts are while a red bar is dragged. */
const view = { tab: "common", level: null, cost: null, query: "", actor: null, live: null };
/** What is on screen now: the token, its buttons by key, and the arranged bar. */
let now = null;
const part = name => root.querySelector(`.${name}`);

export function createBar() {
  root = Object.assign(document.createElement("section"), { id: "arc-bar", className: "arc-ui", hidden: true });
  root.setAttribute("aria-label", "Action bar");
  root.innerHTML = SKELETON;
  document.body.append(root);
  root.addEventListener("click", click);
  root.addEventListener("contextmenu", rightClick);
  root.addEventListener("input", e => {
    view.query = e.target.value;
    drawBar();
  });
  root.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !e.target.matches("input")) return;
    e.stopPropagation();
    Object.assign(view, { query: "" });
    e.target.value = "";
    e.target.blur();
    drawBar();
  });
  // The wheel goes along the buttons.
  root.addEventListener(
    "wheel",
    e => {
      const row = e.target.closest(".common, .slots, .goods");
      if (row) row.scrollLeft += e.deltaY || e.deltaX;
    },
    { passive: true }
  );
  // Clicks and wheel turns stay away from the map.
  for (const n of ["pointerdown", "wheel"]) root.addEventListener(n, e => e.stopPropagation(), { passive: true });
  tellMore(root);
  root.addEventListener("pointerover", e => costs(e.target.closest("[data-key], [data-basic]")));
  root.addEventListener("pointerleave", () => costs(null));
  peekOver(root, () => now?.token ?? null);
  draggable(root, {
    parts: () => now.parts,
    live: parts => {
      const begins = !view.live;
      view.live = parts;
      if (!now) return;
      // Drawn once, with places enough for every width: after that only the widths change.
      if (!parts || begins) return drawBar();
      now.parts = parts;
      widths(now);
    }
  });
  dragAndDrop();
}

/** What the button under the mouse would spend lights up: its action, and the lowest slot that pays for it. */
function costs(b) {
  for (const lit of root.querySelectorAll(".spends")) lit.classList.remove("spends");
  if (!b || !now) return;
  const e = b.dataset.key ? layout.resolve(b.dataset.key, now.byKey) : null,
    cost = b.dataset.basic ? "action" : e?.cost,
    pays = e?.level > 0 && e.activity?.requiresSpellSlot && !arc().goesOn?.(e.activity),
    slot = pays ? slotsFor(now.actor, e.activity.item)[0] : null;
  if (cost in COSTS) root.querySelector(`.pip.${cost}`)?.classList.add("spends");
  if (slot)
    root
      .querySelector(`.well[data-well="${slot.level}"]${slot.pact ? ".pact" : ":not(.pact)"}`)
      ?.classList.add("spends");
}

/** The selected token. A player with nothing selected still has their character. */
function whose() {
  const chosen = arc().state().token;
  if (chosen || game.user.isGM || canvas.tokens?.controlled.length) return chosen;
  return canvas.scene?.tokens.find(t => t.actor && t.actor.id === game.user.character?.id && t.isOwner) ?? null;
}

export function drawBar() {
  const token = canvas.ready ? whose() : null,
    actor = token?.actor,
    visible = !!actor?.items && setting("show");
  // While it hides, with the bar put away too.
  watch(actor ? token : null);
  root.hidden = !visible;
  document.body.classList.toggle("arc-bar-hides-hotbar", visible && setting("hideHotbar"));
  if (!visible) {
    now = null;
    return;
  }
  if (view.actor !== actor.uuid) {
    Object.assign(view, { actor: actor.uuid, level: null, cost: null, tab: setting("tabs")[actor.uuid] ?? "common" });
    closePopover();
  }
  const size = setting("columns") * setting("rows"),
    all = entries(actor, loaded(arc().attacks(actor)), {
      lamps: arc().lights(token),
      unprepared: setting("unprepared")
    });
  // What other modules put on the bar.
  for (const e of buttonsOf({ actor, token })) all[e.tab].push(e);
  const byKey = new Map(
    Object.values(all)
      .flat()
      // `also`: keys of the same thing listed elsewhere, which a saved bar may hold.
      .flatMap(e => [e.key, ...(e.also ?? [])].map(key => [key, e]))
  );
  const shape = { rows: setting("rows"), columns: setting("columns") };
  now = { token, actor, size, shape, all, byKey, state: arc().state(token), fight: !!game.combat?.started };
  now.list = layout.layoutOf(actor);
  now.sections = layout.sections(all);
  now.parts =
    view.live ??
    share(
      shape.columns,
      {
        common: Math.ceil((Object.keys(DEEDS).length + 1) / shape.rows),
        items: Math.ceil(now.sections.items.length / shape.rows)
      },
      setting("split")
    );
  // Without the common actions their room goes to its own.
  now.shared = actor.type !== "npc" || setting("npcDeeds");
  if (!now.shared && now.parts.common) now.parts = { ...now.parts, common: 0, main: now.parts.main + now.parts.common };
  root.classList.toggle("bare", !now.shared);
  root.classList.toggle("folded", setting("folded"));
  root.classList.toggle("needed", needed(now));
  root.style.setProperty("--rest", setting("restOpacity") / 100);
  const wide = tabs(now);
  widths(now);
  root.style.setProperty("--rows", setting("rows"));
  fill(part("effects"), effects(now));
  fill(part("who"), portrait(now));
  fill(part("sets"), weaponSets(now));
  fill(part("alert-place"), alertLine(now));
  fill(part("top nav"), wide);
  const carved = setting("look") === "carved";
  fill(part("vital"), carved ? vital(now) : "");
  fill(part("turn"), carved ? "" : economy(now));
  // The spell slots above the bar already choose the level.
  fill(part("levels"), carved ? "" : levels(now));
  const plenty = parted();
  part("deck").classList.toggle("whole", !plenty);
  fill(part("slots"), plenty ? grid(now.sections.main, view.live ? shape.columns : now.parts.main, now) : buttons(now));
  fill(part("goods"), plenty ? grid(now.sections.items, view.live ? shape.columns : now.parts.items, now) : "");
  fill(part("side"), side(now));
  fill(part("common"), now.shared ? common(now) : "");
  fill(part("tune"), tune());
  fill(part("finish"), finish(now));
  fit(root, sized("barSize"));
}

function widths({ shape, parts }) {
  for (const [name, n] of Object.entries({ columns: shape.columns, ...parts })) root.style.setProperty(`--${name}`, n);
}
/** Somebody waits for this bar: it does not fade while the mouse is away. */
export function needed({ actor, state, fight }) {
  const { hp, death } = actor.system.attributes ?? {},
    dying = actor.type === "character" && !!death && (hp?.value ?? 1) <= 0 && death.success < 3 && death.failure < 3;
  return !state.enabled || !!state.aiming || (fight && !!state.turn) || dying;
}

/* The parts */

/** The Hit Points the portrait showed last, and whether they went up to get there: then the blood does not wait. */
let life = {};
function mended(uuid, now) {
  if (life.uuid !== uuid) life = { uuid, now, up: false };
  else if (life.now !== now) life = { uuid, now, up: now > life.now };
  return life.up;
}
/** How high above the ground, or how deep below it: after a climb or while it flies. */
export function heightOf({ elevation }) {
  if (!elevation) return "";
  const units = canvas.scene?.grid?.units ?? "ft";
  return `<span class="height">${icon(elevation > 0 ? "arrow-up" : "arrow-down")} ${tidy(Math.abs(elevation))} ${esc(units)}</span>`;
}
function portrait({ token, actor }) {
  note(actor);
  const ward = wardOf(actor),
    { classes } = health(actor, "bar"),
    is = name => `data-is="${esc(actor.uuid)}-${name}"`;
  const { hp = {}, ac, death, inspiration } = actor.system.attributes ?? {},
    max = hp.effectiveMax ?? hp.max ?? 0,
    dying = death && (hp.value ?? 1) <= 0 && actor.type === "character",
    armed = actor.items.some(layout.holdable),
    spares = arc().knockOut(),
    armor = ac?.value ? `. Armor Class ${ac.value}` : "";
  const dots = (n, kind) => Array.from({ length: 3 }, (_, i) => `<i class="${i < n ? kind : ""}"></i>`).join(""),
    round = (name, attrs, i, label) => small(`class="gem ${name}" ${attrs}`, i, label);
  return `<button type="button" class="face ${classes}" ${is("face")} data-actor="${esc(actor.uuid)}" style="--extra:${percent(hp.temp, max)}%" data-do="sheet" data-tooltip="${esc(token.name)}${armor}. Click to open the sheet" aria-label="Open ${esc(token.name)}'s sheet${armor}"><img src="${esc(faceOf(actor, token))}" alt=""><span class="blood ${mended(actor.uuid, percent(hp.value, max)) ? "mended" : ""}" style="--at:${percent(hp.value, max) / 100}"><i></i><i></i></span>${awaited(actor)}${heightOf(token)}</button>
    ${round("more", `data-do="more" data-pop="more"`, "gear", "Conditions, settings and more")}
    ${actor.type === "character" ? round("star", `data-do="inspire" aria-pressed="${!!inspiration}"`, "star", "Heroic Inspiration") : ""}
    ${armed ? round("spare", `data-do="spare" aria-pressed="${spares}"`, "hand-fist", spares ? "Knock out: your melee attacks leave a creature Unconscious with 1 Hit Point. Click to kill again" : "Knock out instead of killing: off") : ""}
    ${dying ? `<button type="button" class="death" data-do="death" data-tooltip="Roll a death save" aria-label="Roll a death save">${icon("skull")}<span>${dots(death.success, "good")}</span><span>${dots(death.failure, "bad")}</span></button>` : ""}
    <button type="button" class="hp" ${is("hp")} data-do="hp" data-pop="hp" data-tooltip="Damage or heal" aria-label="${hp.value ?? 0} of ${max} Hit Points">${gauge(hp.value, max)}<b>${hp.value ?? 0}/${max}${hp.temp ? ` <em>+${hp.temp}</em>` : ""}${ward ? ` <u data-tooltip="Arcane Ward">${ward}</u>` : ""}</b></button>`;
}
/** What is on the creature, Concentration first. */
function effects({ actor }) {
  const held = new Set([...(actor.concentration?.effects ?? [])].map(e => e.id));
  return [...(actor.temporaryEffects ?? [])]
    .sort((a, b) => held.has(b.id) - held.has(a.id))
    .slice(0, 16)
    .map(
      e =>
        `<button type="button" class="effect ${held.has(e.id) ? "held" : ""}" data-effect="${esc(e.uuid)}" data-is="${esc(e.uuid)}" ${rich(e.uuid)} aria-label="${esc(e.name)}. Right-click to end it."><img src="${esc(e.img)}" alt=""></button>`
    )
    .join("");
}
/** What is in hand, large. Above it, small, what a click takes in hand instead. */
function weaponSets({ actor, state }) {
  const { active, list, summoned } = layout.setsOf(actor);
  if (!actor.items.some(layout.holdable)) return "";
  const aiming = state.aiming?.activity?.item?.id;
  const hand = (item, second = false) =>
    item
      ? `<span data-hand="${esc(item.id)}" class="${item.id === aiming ? "aiming" : ""} ${second ? "second" : ""}"><img src="${esc(item.img)}" alt="">${second ? "<em>2H</em>" : item.system.properties?.has?.("mgc") ? "<u></u>" : ""}</span>`
      : "<span></span>";
  const button = (ids, n) => {
    const [first, other] = ids.map(id => actor.items.get(id)).filter(Boolean),
      held = n === active,
      lent = n === layout.SUMMONED,
      names =
        [first, other]
          .map(i => i?.name)
          .filter(Boolean)
          .join(", ") || "empty",
      label = `${lent ? "Summoned" : `Weapon set ${n + 1}`}: ${esc(names)}`,
      does = first ? (held ? "Click one to attack with it. " : "Click to hold it. ") : "",
      help = `${does}${lent ? "It goes when the spell ends." : "Drop a weapon here to hold it. Right-click to arrange the sets."}`;
    return `<button type="button" class="${held ? "hands" : "rack"} ${lent ? "lent" : ""}" data-set="${n}" data-pop="set${n}" data-is="set${n}${held ? "-held" : ""}" data-tooltip="${label}. ${help}" aria-label="${label}">${hand(first)}${layout.isTwoHanded(first) ? hand(first, true) : hand(other)}</button>`;
  };
  const all = [...(summoned.length ? [[summoned, layout.SUMMONED]] : []), ...list.map((ids, n) => [ids, n])],
    away = all.filter(([, n]) => n !== active),
    inHand = all.find(([, n]) => n === active);
  return `${small(`class="arms" data-do="arms" data-pop="arms"`, "gear", "Weapon sets")}<div class="racks">${away.map(set => button(...set)).join("")}</div>
    <div class="in-hand">${button(...inHand)}${small(`class="swap" data-do="swap"`, "rotate", "Change the weapon set")}</div>`;
}
const alertLine = ({ state }) =>
  state.enabled
    ? ""
    : `<div class="alert" role="alert"><span>Automation is off in this world.</span>${game.user.isGM ? `<button type="button" data-do="enable">Turn on</button>` : ""}</div>`;

/** The tabs, by what they show. One without anything is left out; Custom is always there. */
function tabs({ actor, all }) {
  const own = [...all.features, ...all.spells],
    shown = [
      ["common", "Common", true],
      ["class", calling(actor), own.length],
      ["items", "Items", all.items.length],
      ["passives", "Passives", all.passives.length],
      ["custom", "Custom", true]
    ].filter(([, , there]) => there);
  if (!shown.some(([k]) => k === view.tab)) view.tab = "common";
  return `${small(`class="fold" data-do="fold" aria-expanded="true"`, "angles-right", "Fold the bar away")}${shown
    .map(
      ([k, label]) =>
        `<button type="button" data-tab="${k}" aria-pressed="${!view.query && k === view.tab}">${esc(label)}</button>`
    )
    .join("")}`;
}
/** What is left this turn. Each one is also a filter: only what costs that. */
const pips = ({ state, fight }, draw) =>
  Object.entries(COSTS)
    .map(([kind, [i, label]]) => {
      const ready = !fight || state[kind];
      // "1/2": attacks left in the Attack action it has taken.
      const { left, of } = (kind === "action" && fight && state.attacks) || {},
        swings = of > 1 && left > 0 ? `<b class="swings" data-tooltip="Attacks left">${left}/${of}</b>` : "";
      return `<button type="button" class="pip ${kind} ${ready ? "" : "spent"}" data-cost="${kind}" aria-pressed="${view.cost === kind}" data-tooltip="${label}: ${ready ? "ready" : "spent"}. Click to show only what costs it." aria-label="${label}: ${ready ? "ready" : "spent"}${swings ? `, ${left} of ${of} attacks left` : ""}">${draw(i)}${swings}</button>`;
    })
    .join("");
const counted = (r, i, label) =>
  r?.max ? `<span class="count" data-tooltip="${label}">${icon(i)} ${r.value}/${r.max}</span>` : "";
const legendary = ({ legact, legres } = {}) =>
  `${counted(legact, "crown", "Legendary Actions")}${counted(legres, "shield-halved", "Legendary Resistances")}`;

/** Whole feet, but 7.5 m stay 7.5 m. */
const tidy = value => (canvas.scene?.grid?.units === "ft" ? Math.round(value) : Math.round(value * 10) / 10);

/** The carved look: what is left this turn and the spell slots, in a row above the bar. The movement is on End Turn. */
function vital(data) {
  const { actor, all } = data;
  return `<div class="orbs">${pips(data, () => `<i class="orb"></i>`)}${legendary(actor.system.resources)}</div>
    <div class="wells" data-is="${esc(actor.uuid)}">${wells(actor, all.spells)}</div><div class="pools" data-is="${esc(actor.uuid)}-pools">${resources(actor)}</div>`;
}
/** The resources of its class, in dots. */
const resources = actor =>
  pools(actor)
    .slice(0, 4)
    .map(({ name, img, left, max }) => {
      const label = `${name}: ${left} of ${max}`,
        dots = Array.from({ length: max }, (_, n) => `<i class="${n < left ? "on" : ""}"></i>`).join("");
      return `<span class="pool" role="img" data-tooltip="${esc(label)}" aria-label="${esc(label)}"><img src="${esc(img)}" alt="">${max > 5 ? `<em>${left}/${max}</em>` : dots}</span>`;
    })
    .join("");
function wells(actor, spells) {
  if (!spells.length) return "";
  const open = view.tab === "class" && !view.query ? view.level : null,
    cantrips = spells.some(e => !e.level)
      ? `<button type="button" class="well" data-well="0" aria-pressed="${open === 0}" data-tooltip="Cantrips" aria-label="Cantrips"><b>${icon("infinity")}</b></button>`
      : "";
  const well = ({ level, value, max, pact }) => {
    const name = `${pact ? "Pact Magic, level" : "Level"} ${level}: ${value} of ${max} slots`,
      cells =
        max > 6
          ? `<em>${value}/${max}</em>`
          : Array.from({ length: max }, (_, n) => `<i class="${n < value ? "on" : ""}"></i>`).join("");
    return `<button type="button" class="well ${pact ? "pact" : ""}" data-well="${level}" aria-pressed="${open === level}" data-tooltip="${name}. Click to show these spells." aria-label="${name}"><b>${ROMAN[level] ?? level}</b><span>${cells}</span></button>`;
  };
  return cantrips + slots(actor).map(well).join("") + book(actor, "well");
}
/** Shows the spells that are not prepared, or puts them away. Only for who has some. */
function book(actor, kind) {
  if (!hasUnprepared(actor)) return "";
  const on = setting("unprepared");
  return small(
    `class="${kind} book" data-do="unprepared" aria-pressed="${on}"`,
    on ? "book-open" : "book",
    on ? "Put the spells that are not prepared away" : "Show the spells that are not prepared too"
  );
}
function economy(data) {
  const { state, actor } = data,
    m = state.movement,
    units = canvas.scene?.grid?.units ?? "ft",
    feet = m && tidy(m.limited ? m.left : m.speed);
  return `${pips(data, icon)}
    ${m ? `<span class="count" data-tooltip="${m.limited ? "Movement left" : "Speed"}">${icon("person-walking")} ${feet} ${units}</span>` : ""}
    ${legendary(actor.system.resources)}`;
}
function levels({ actor, all }) {
  if (view.tab !== "class" || view.query || !all.spells.length) return "";
  const own = [...new Set(all.spells.map(e => e.level))],
    have = slots(actor),
    pips = level =>
      have
        .filter(s => s.level === level)
        .map(
          s =>
            `<span class="${s.pact ? "pact" : ""}">${s.max > 6 ? `${s.value}/${s.max}` : Array.from({ length: s.max }, (_, n) => `<i class="${n < s.value ? "on" : ""}"></i>`).join("")}</span>`
        )
        .join("");
  const list = [...new Set([...own, ...have.map(s => s.level)])].sort((a, b) => a - b);
  return [null, ...list]
    .map(
      l =>
        `<button type="button" data-level="${l ?? ""}" aria-pressed="${view.level === l}">${l === null ? "All" : l ? `Level ${l}` : "Cantrips"} ${l ? pips(l) : ""}</button>`
    )
    .concat(book(actor, ""))
    .join("");
}
/** The common bar with its three parts, and nothing that narrows it down. */
const parted = () => view.tab === "common" && !view.query && !view.cost;
/** The buttons of the open tab, or what the search found in all of them. */
function chosen({ actor, all, byKey, list, size }) {
  const words = view.query.toLowerCase().split(/\s+/).filter(Boolean),
    everything = [...new Set(byKey.values())],
    own = [...all.features, ...all.spells];
  if (words.length) return everything.filter(e => words.every(w => `${e.name} ${e.hint}`.toLowerCase().includes(w)));
  if (view.cost) return (view.tab === "class" ? own : everything).filter(e => e.cost === view.cost);
  if (view.tab === "class") return view.level === null ? own : all.spells.filter(e => e.level === view.level);
  if (view.tab !== "custom") return all[view.tab];
  // A weapon that was put away lends its place to one that is held now.
  const held = all.weapons.filter(e => !list.includes(e.key)),
    isWeapon = key => actor.items.get(key.split(".")[0])?.type === "weapon";
  return Array.from({ length: Math.max(size, list.length) }, (_, at) => {
    const key = list[at],
      entry = key && (layout.resolve(key, byKey) ?? (isWeapon(key) ? held.shift() : null));
    return { at, key, ...entry };
  });
}
function buttons(data) {
  const list = chosen(data);
  if (view.tab === "custom" && list[0] && "at" in list[0])
    return list.map(e => button(e, data, layout.cellOf(e.at, data.shape))).join("");
  return list.length ? grid(list, data.shape.columns, data) : `<p>Nothing to use here.</p>`;
}
/** A list down the columns, and empty places to the end. Written along the rows: the keys count them so. */
function grid(list, columns, data) {
  const { rows } = data.shape,
    wide = Math.max(columns, Math.ceil(list.length / rows)),
    out = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < wide; column++)
      out.push(button(list[column * rows + row] ?? {}, data, { row, column }));
  return out.join("");
}
/** Why it cannot be used now: one line for each reason. Empty when it can. */
function against(e, { state, fight }) {
  const out = [];
  if (e.off)
    out.push(
      e.unprepared
        ? "This spell is not prepared."
        : e.level > 0
          ? "No spell slot or use left for it."
          : e.tab === "items"
            ? "None left."
            : "No uses left until a rest or a recharge."
    );
  if (e.ammo?.out) out.push(loadOf(e.ammo));
  // Hands count in a fight and outside it.
  const hands = e.lamp ? e.lamp.why : e.activity && arc().hands(e.activity);
  if (hands) out.push(hands);
  if (!fight || !state.turn || !e.activity) return out;
  if (COSTS[e.cost] && !state[e.cost]) out.push(`Your ${COSTS[e.cost][1]} is spent.`);
  try {
    for (const text of arc().issues(e.activity) ?? [])
      if (!out.length || !/\b(?:spent|already)\b/i.test(text)) out.push(text);
  } catch (err) {
    console.warn(`${ID} | ${e.name}`, err);
  }
  return [...new Set(out)].slice(0, 4);
}
/** The small marks on a button: its level, what is left, what it shoots, what it costs. */
const corners = e =>
  `${
    e.level ? `<span class="level">${ROMAN[e.level] ?? e.level}</span>` : ""
  }${e.badge ? `<span class="badge">${esc(e.badge)}</span>` : ""}${chip(e.ammo)}${e.cost in COSTS ? `<span class="cost ${e.cost}"></span>` : ""}${e.lamp?.lit ? `<span class="flame">${icon("fire")}</span>` : ""}${e.concentration ? `<span class="focus">C</span>` : ""}${e.higher ? `<span class="higher ${e.badge ? "under" : ""}">+</span>` : ""}`;
function button(e, data, { row, column }) {
  const { state } = data,
    place = `style="grid-area:${row + 1}/${column + 1}" ${"at" in e ? `data-at="${e.at}"` : ""}`;
  if (!e.name) {
    const gone = e.key ? `data-tooltip="Not available now. Right-click to take it off."` : "";
    return `<span class="slot empty ${e.key ? "gone" : ""}" ${place} ${gone}></span>`;
  }
  const aiming = state.aiming?.activity?.uuid,
    active = aiming && [e.activity, ...(e.parts ?? [])].some(a => a?.uuid === aiming),
    reasons = against(e, data),
    late = !e.off && reasons.length > 0;
  const label = `${e.name}${e.hint ? `, ${e.hint}` : ""}${reasons.length ? `. Not now: ${reasons.join(" ")}` : ""}`;
  return `<button type="button" class="slot ${e.off ? "off" : ""} ${late ? "late" : ""} ${active ? "aiming" : ""} ${e.lamp ? "lamp" : ""} ${e.lamp?.lit ? "burning" : ""}" draggable="${!setting("locked")}" data-key="${esc(e.key)}" data-is="${esc(e.key)}" data-pop="${esc(e.key)}" ${place} aria-disabled="${!!e.off}" ${tipOf(e, reasons, e.lamp ? stateOf(e.lamp) : e.ammo?.out ? "" : loadOf(e.ammo))} aria-label="${esc(e.lamp ? `${label}. ${stateOf(e.lamp)}` : label)}"><img src="${esc(e.img)}" alt="" draggable="false">${corners(e)}</button>`;
}
const small = (attrs, i, label, art = null) =>
  `<button type="button" ${attrs} data-tooltip="${esc(label)}" aria-label="${esc(label)}">${(art && picture(art)) ?? icon(i)}</button>`;
/** What every creature can do, at the head of the bar. Out of a fight some of it means nothing. */
function common(data) {
  const ways = arc().climbs(data.token),
    can = ways.up > 0 || ways.down > 0;
  return `${deedButtons(data)}${small(`class="${can ? "" : "late"}" data-do="climb" data-pop="climb" aria-disabled="${!can}"`, "mountain", can ? "Climb" : "Climb. No wall or ledge beside you", "sundries/survival/climbing-anchor-steel-grey")}`;
}
/** Beside the portrait. */
const side = () => small(`data-do="dice" data-pop="dice"`, "dice-d20", "Checks and saves");
/** At the end of the bar: lock it, more or fewer rows. Folded: only the way back. */
function tune() {
  if (setting("folded")) return small(`data-do="fold" aria-expanded="false"`, "angles-left", "Open the bar");
  const locked = setting("locked"),
    // The GM decided it for everyone.
    held = setting("table")?.locked !== undefined,
    rows = setting("rows"),
    [least, most] = SETTINGS.rows.range;
  const lock = small(
    `data-do="lock" aria-pressed="${locked}" ${held ? "disabled" : ""}`,
    locked ? "lock" : "lock-open",
    locked ? "Locked: nothing can be dragged. Click to unlock" : "Lock the buttons in their places"
  );
  return `${lock}${small(`data-do="taller" ${rows >= most ? "disabled" : ""}`, "plus", "One more row")}${small(`data-do="lower" ${rows <= least ? "disabled" : ""}`, "minus", "One row less")}`;
}
/** End Turn, with the movement left around it. */
function finish({ state, token, actor, fight }) {
  const fighter = game.combat?.combatants.find(c => c.tokenId === token.id);
  if (fighter && fighter.initiative === null)
    return `<button type="button" class="end" data-do="initiative">Roll Initiative</button>`;
  if (!fight)
    return ["character", "npc"].includes(actor.type)
      ? `<button type="button" class="end rest" data-do="rest" data-pop="rest">${icon("campground")}<span>Rest</span></button>`
      : "";
  if (!fighter) return "";
  const m = state.movement,
    whole = m ? m.speed * (1 + (m.dashes ?? 0)) : 0,
    left = m?.limited ? percent(m.left, whole) : 100,
    units = canvas.scene?.grid?.units ?? "ft",
    feet = m ? tidy(m.limited ? m.left : m.speed) : 0,
    // The plain look says it beside the actions.
    walk =
      m && setting("look") === "carved"
        ? `<small data-tooltip="Movement left: ${feet} of ${tidy(whole)} ${units}">${icon("person-walking")} ${feet} ${units}</small>`
        : "";
  // Nothing left to spend: the button asks for the click.
  const idle = state.turn && !state.action && !state.bonus && left < 1;
  return `<button type="button" data-is="${esc(token.id)}" class="end ${idle ? "idle" : ""}" style="--left:${left}%" data-do="end" ${state.turn ? "" : "disabled"}><span>${state.turn ? "End Turn" : "Not your turn"}</span>${walk}</button>`;
}

/* The mouse */

const DO = {
  sheet: ({ actor }) => actor.sheet.render(true),
  inspire: ({ actor }) => actor.update({ "system.attributes.inspiration": !actor.system.attributes.inspiration }),
  death: ({ actor }, b, event) => actor.rollDeathSave({ event }),
  hp: ({ actor }, b) => hitPoints(b, actor),
  dice: ({ actor }, b) => dice(b, actor),
  automatic: ({ actor }) => layout.automaticAgain(actor),
  more: ({ actor }, b) => moreOf(b, actor),
  climb: ({ token }, b) => climbing(b, token),
  fold: () => game.settings.set(ID, "folded", !setting("folded")),
  unprepared: async () => {
    const on = !setting("unprepared");
    await game.settings.set(ID, "unprepared", on);
    if (on) look({ tab: "class", cost: null, query: "" });
  },
  taller: () => game.settings.set(ID, "rows", setting("rows") + 1),
  lower: () => game.settings.set(ID, "rows", setting("rows") - 1),
  lock: () => game.settings.set(ID, "locked", !setting("locked")),
  rest: ({ actor }, b) => resting(b, actor),
  swap: () => changeSet(1),
  arms: ({ actor }, b) => setsPanel(b, actor),
  spare: () => arc().knockOut(!arc().knockOut()),
  settings: () => SettingsPanel.open(),
  initiative: ({ actor }, b, event) => actor.rollInitiativeDialog({ event }),
  end: ({ state }) => (state.turn ? game.combat.nextTurn() : null),
  enable: async () => {
    await game.settings.set("arc-core", "enabled", true);
    ui.controls?.render?.({ reset: true });
  },
  bug: () => game.modules.get("arc-core").api.bugReport()
};
function moreOf(anchor, actor) {
  const row = (id, i, label) => `<button type="button" data-id="${id}">${icon(i)}<span>${label}</span></button>`,
    html = `<div class="list">${row("conditions", "heart-crack", "Conditions")}${row("settings", "gear", "Settings of the interface")}${row("copies", "copy", "Copies of the Custom tab")}${
      layout.arranged(actor) ? row("automatic", "eraser", "Empty the Custom tab") : ""
    }${row("bug", "bug", "Report a bug")}</div>`;
  popover(anchor, html, {
    pick: ({ dataset: { id } }) => {
      const opens = { conditions, copies }[id];
      if (!opens) return void safely("Options", () => DO[id]({ actor }));
      closePopover();
      opens(anchor, actor);
      return true;
    }
  });
}
function resting(anchor, actor) {
  const html = `<h4>Rest</h4><div class="list"><button type="button" data-id="shortRest">${icon("mug-hot")}<span>Short Rest</span></button><button type="button" data-id="longRest">${icon("campground")}<span>Long Rest</span></button></div>`;
  popover(anchor, html, { pick: button => void safely("Resting", () => actor[button.dataset.id]()) });
}
/** One way goes at once; up or down is a question. */
function climbing(anchor, token) {
  const { up, down } = arc().climbs(token),
    units = canvas.scene?.grid?.units ?? "ft";
  if (!up && !down) return ui.notifications.warn("There is no wall or ledge to climb beside you.");
  if (!down) return arc().climb(token, up);
  const row = (feet, i, label) => `<button type="button" data-feet="${feet}">${icon(i)}<span>${label}</span></button>`,
    html = `<h4>Climb</h4><div class="list">${up ? row(up, "arrow-up", `Up ${tidy(up)} ${units}`) : ""}${row(-down, "arrow-down", `Down ${tidy(down)} ${units}`)}</div>`;
  return popover(anchor, html, {
    pick: button => void safely("Climb", () => arc().climb(token, Number(button.dataset.feet)))
  });
}
/** The tab each creature was left on, for this person: the last ones that were looked at. */
function rememberTab(uuid, tab) {
  const { [uuid]: before, ...rest } = setting("tabs");
  if (before === tab) return;
  const kept = Object.entries(rest).slice(-TABS_KEPT + 1);
  game.settings.set(ID, "tabs", { ...Object.fromEntries(kept), [uuid]: tab });
}
const TABS_KEPT = 40;
function look(changes) {
  Object.assign(view, changes);
  if (now && "tab" in changes) rememberTab(now.actor.uuid, view.tab);
  if (!view.query) root.querySelector(".find input").value = "";
  drawBar();
}
async function click(event) {
  const b = event.target.closest("button");
  if (!b || !now) return;
  const d = b.dataset,
    data = now;
  if (event.detail) b.blur();
  if (d.tab) return look({ tab: d.tab, level: null, cost: null, query: "" });
  if (d.well) {
    const level = Number(d.well),
      again = view.tab === "class" && view.level === level;
    return look({ tab: "class", level: again ? null : level, cost: null, query: "" });
  }
  if ("level" in d) return look({ level: d.level === "" ? null : Number(d.level) });
  if (d.cost) return look({ cost: view.cost === d.cost ? null : d.cost, query: "" });
  await safely(b.getAttribute("aria-label") ?? b.textContent.trim(), () => {
    if (d.basic) return doDeed(b, d.basic, data);
    if (d.set) return pickSet(b, data, setId(d.set), event);
    if (d.key && event.target.closest(".ammo")) return chooseAmmo(b, layout.resolve(d.key, data.byKey));
    if (d.key) return useSlot(b, d.key, data);
    return DO[d.do]?.(data, b, event);
  });
  refreshSoon();
}
const refreshSoon = () => Hooks.callAll(`${ID}.refresh`);
function useSlot(anchor, key, { byKey, token }) {
  const entry = layout.resolve(key, byKey);
  if (!entry) return null;
  if (entry.off) return ui.notifications.warn(`${entry.name}: ${against(entry, now).join(" ")}`);
  return use(anchor, entry, token);
}
const setId = text => (text === layout.SUMMONED ? text : Number(text));
/** A set that is put away is taken in hand. What is in hand already attacks. */
async function pickSet(anchor, { actor, token }, n, event) {
  const sets = layout.setsOf(actor),
    ids = n === layout.SUMMONED ? sets.summoned : sets.list[n];
  if (!ids.length) return setsPanel(anchor, actor, n);
  if (n !== sets.active) return layout.hold(actor, sets, n);
  // The second click of a double-click on a set that was just taken is no order to attack.
  if (event.detail > 1) return null;
  // Put away on the sheet meanwhile: it has to be in hand first.
  if (ids.some(id => actor.items.get(id)?.system.equipped === false)) await layout.hold(actor, sets, n);
  return strikeWith(anchor, token, ids, event.target.closest("[data-hand]")?.dataset.hand);
}
function rightClick(event) {
  event.preventDefault();
  event.stopPropagation();
  if (!now) return;
  const { actor, byKey, list, size } = now,
    effect = event.target.closest("[data-effect]"),
    set = event.target.closest("[data-set]"),
    slot = event.target.closest(".slot");
  if (effect) return void safely("Ending the effect", () => endEffect(actor, effect.dataset.effect));
  if (set) return set.dataset.set === layout.SUMMONED ? null : setsPanel(set, actor, Number(set.dataset.set));
  if (!slot) return;
  const at = "at" in slot.dataset ? Number(slot.dataset.at) : null,
    entry = slot.dataset.key && layout.resolve(slot.dataset.key, byKey);
  if (entry) menu(slot, entry, { actor, list, at, size });
  else if (at !== null && list[at]) safely("Taking it off", () => layout.remove(actor, list, at));
}
async function endEffect(actor, uuid) {
  const effect = await fromUuid(uuid);
  if (!effect) return;
  if (actor.concentration?.effects.has(effect)) return actor.endConcentration(effect);
  // An effect that an item keeps giving is only switched off.
  return effect.parent === actor ? effect.delete() : effect.update({ disabled: true });
}
/** Keys: the button at this place of what is open. */
export function pressSlot(n) {
  const slot = root && !root.hidden ? root.querySelectorAll(".slots .slot, .goods .slot")[n] : null;
  if (!slot?.dataset.key) return false;
  slot.click();
  return true;
}
/** The keys of the Custom tab, whatever tab is open. */
export function pressCustom(n) {
  const token = root && canvas.ready ? (now?.token ?? whose()) : null;
  if (!token?.actor?.items) return false;
  // Hidden, the bar has not read the creature.
  if (!now) return false;
  const key = now.list[n];
  if (!key) return false;
  const open = [...root.querySelectorAll(".slot[data-key]")].find(b => b.dataset.key === key && b.offsetParent),
    name = layout.resolve(key, now.byKey)?.name ?? "Custom";
  safely(name, () => useSlot(open ?? part("top"), key, now)).then(refreshSoon);
  return true;
}
/** The key of an action that needs no item. It works with the bar hidden too. */
export function pressDeed(id) {
  const token = root && canvas.ready ? (now?.token ?? whose()) : null;
  if (!token?.actor) return false;
  const b = root.querySelector(`[data-basic="${id}"]`),
    data = { token, actor: token.actor, state: arc().state(token), fight: !!game.combat?.started };
  safely(DEEDS[id].label, () => doDeed(b?.offsetParent ? b : document.body, id, data)).then(refreshSoon);
  return true;
}
/** The key for the torch. It works with the bar hidden too. */
export function pressLamp() {
  const token = root && canvas.ready ? (now?.token ?? whose()) : null;
  if (!token?.actor) return false;
  const b = root.querySelector(".slot.lamp");
  safely("Light", () => lighting(b?.offsetParent ? b : document.body, token)).then(refreshSoon);
  return true;
}
/** Take the next set in hand, or the one before. */
export function changeSet(step) {
  const actor = root && canvas.ready ? (now?.actor ?? whose()?.actor) : null;
  if (!actor?.items) return false;
  const sets = layout.setsOf(actor),
    n = layout.besides(sets, step);
  if (n === null) ui.notifications.info("There is no other weapon set. Drop a weapon in one, on the bar.");
  else safely("Weapon set", () => layout.hold(actor, sets, n));
  return true;
}
export const endTurn = () => !!now && now.state.turn && (DO.end(now), true);

/* Arranging */

function dragAndDrop() {
  root.addEventListener("dragstart", event => {
    const slot = event.target.closest?.(".slot[data-key]");
    if (!slot) return;
    closePopover();
    game.tooltip?.deactivate();
    dragging = { key: slot.dataset.key, from: "at" in slot.dataset ? Number(slot.dataset.at) : null };
    event.dataTransfer.effectAllowed = "copyMove";
    event.dataTransfer.setData("text/plain", JSON.stringify({ type: "arc-bar", ...dragging }));
  });
  root.addEventListener("dragover", event => {
    const tab = event.target.closest("[data-tab=custom]");
    if (tab && view.tab !== "custom") look({ tab: "custom", cost: null, query: "" });
    const over = event.target.closest(".slot, [data-set]");
    if (over) event.preventDefault();
    root.querySelector(".over")?.classList.remove("over");
    over?.classList.add("over");
  });
  root.addEventListener("drop", event => {
    event.preventDefault();
    event.stopPropagation();
    root.querySelector(".over")?.classList.remove("over");
    const { target } = event;
    let data = null;
    try {
      data = JSON.parse(event.dataTransfer.getData("text/plain"));
    } catch {
      return;
    }
    safely("Arranging the bar", () => dropped(target, data));
  });
  root.addEventListener("dragend", event => {
    const at = dragging?.from ?? null;
    dragging = null;
    const box = root.getBoundingClientRect(),
      out =
        event.clientY < box.top || event.clientY > box.bottom || event.clientX < box.left || event.clientX > box.right;
    // Dragged off the bar: taken off. Escape reports no place at all.
    if (at !== null && out && (event.clientX || event.clientY) && now)
      safely("Taking it off", () => layout.remove(now.actor, now.list, at));
  });
}
async function dropped(target, data) {
  if (!now) return;
  const over = target.closest(".slot[data-key]")?.dataset.key;
  if (over && (await loadDropped(layout.resolve(over, now.byKey), data))) return;
  const { actor, list } = now,
    set = target.closest("[data-set]"),
    slot = target.closest(".slot[data-at]"),
    mine = data.type === "arc-bar",
    key = mine ? data.key : await layout.keyFromDrop(actor, data);
  if (!key) return void ui.notifications.warn("Only this creature's own items, and macros, go on its bar.");
  if (set?.dataset.set === layout.SUMMONED)
    return void ui.notifications.warn("Only the spell puts something in this set.");
  if (set) {
    const item = actor.items.get(key.split(".")[0]),
      sets = layout.setsOf(actor),
      chosenSet = sets.list[Number(set.dataset.set)];
    if (!item || !layout.holdable(item)) return void ui.notifications.warn("Only weapons and shields go in a set.");
    const n = Number(set.dataset.set),
      ids = layout.withItem(actor, chosenSet, item);
    if (!ids) return;
    // What is dropped in a set is held from now on.
    const before = sets.list.flat();
    sets.list[n] = ids;
    return layout.hold(actor, sets, n, before);
  }
  if (!set && setting("locked")) return void ui.notifications.warn("The bar is locked. The lock beside it opens it.");
  if (slot) return layout.put(actor, list, key, Number(slot.dataset.at), mine ? data.from : null);
  // Dropped on another tab: it goes to the first free place of the one that can be arranged.
  if (!target.closest(".deck, [data-tab=custom]") || (mine && target.closest(".deck"))) return;
  look({ tab: "custom", cost: null, query: "" });
  return layout.add(actor, list, key, now.size);
}
