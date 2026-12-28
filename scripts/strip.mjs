/** The turn order across the top: whoever acts now comes first. */
import { sized } from "./size.mjs";
import { setting, esc, icon, fill, visit, aimAt, lightUp, safely } from "./shared.mjs";
import { faceOf, knows, health, marks, targeted, cross } from "./portrait.mjs";
import { fighterMenu } from "./fighter-menu.mjs";
import { closePopover } from "./popover.mjs";
import { awaited } from "./waiting.mjs";
import { note } from "./flash.mjs";
import { colourOf, SIDE_NAMES, sideOf } from "./sides.mjs";

let root = null,
  dragged = null;
const fighterOf = event => game.combat?.combatants.get(event.target.closest("[data-fighter]")?.dataset.fighter);

const DO = {
  tracker: () => ui.combat.renderPopout(),
  roundBack: () => game.combat.previousRound(),
  roundNext: () => game.combat.nextRound(),
  back: () => game.combat.previousTurn(),
  next: () => game.combat.nextTurn(),
  begin: () => game.combat.startCombat(),
  all: () => game.combat.rollAll(),
  rest: () => game.combat.rollNPC(),
  reset: () => game.combat.resetAll(),
  end: () => game.combat.endCombat()
};
/**
 * The Initiative that puts one fighter before another (or after it), and what it takes for that: with a tie there is
 * nothing in between, and those ahead go up a little. `turns`: everyone, in order.
 */
export function between(turns, moved, target, after = false) {
  const list = turns.filter(c => c.id !== moved && c.initiative !== null),
    at = list.findIndex(c => c.id === target);
  if (moved === target || at < 0) return [];
  const place = at + (after ? 1 : 0),
    above = list[place - 1]?.initiative,
    below = list[place]?.initiative;
  if (above === undefined) return [{ _id: moved, initiative: below + 1 }];
  if (below === undefined) return [{ _id: moved, initiative: above - 1 }];
  if (above !== below) return [{ _id: moved, initiative: Math.round(((above + below) / 2) * 1000) / 1000 }];
  const tied = list.slice(0, place).filter(c => c.initiative === above);
  return [{ _id: moved, initiative: above + 0.001 }, ...tied.map(c => ({ _id: c.id, initiative: above + 0.002 }))];
}
/** The GM drags a portrait along the row. */
function dragging() {
  const seat = event => event.target.closest?.("[data-fighter]"),
    clear = () => root.querySelector(".over")?.classList.remove("over", "after"),
    after = (event, card) => {
      const box = card.getBoundingClientRect();
      return event.clientX > box.left + box.width / 2;
    };
  root.addEventListener("dragstart", event => {
    dragged = seat(event)?.dataset.fighter ?? null;
    if (!dragged) return;
    closePopover();
    game.tooltip?.deactivate();
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", JSON.stringify({ type: "arc-fighter", id: dragged }));
  });
  root.addEventListener("dragover", event => {
    const card = dragged && seat(event);
    clear();
    if (!card) return;
    event.preventDefault();
    card.classList.add("over");
    card.classList.toggle("after", after(event, card));
  });
  root.addEventListener("drop", event => {
    const card = dragged && seat(event),
      moved = dragged;
    clear();
    if (!card) return;
    event.preventDefault();
    event.stopPropagation();
    const updates = between(game.combat.turns, moved, card.dataset.fighter, after(event, card));
    if (updates.length) safely("Initiative", () => game.combat.updateEmbeddedDocuments("Combatant", updates));
  });
  root.addEventListener("dragend", () => {
    dragged = null;
    clear();
  });
}
/** A monster that falls leaves the combat, when the GM wants that. One screen does it. */
export function leaveCombat(fighter, changes) {
  if (!changes.defeated || setting("stripDead") !== "out" || game.users.activeGM !== game.user) return;
  if (!fighter.actor?.hasPlayerOwner) safely("Combat", () => fighter.delete());
}
export function createStrip() {
  root = Object.assign(document.createElement("section"), { id: "arc-strip", className: "arc-ui", hidden: true });
  root.setAttribute("aria-label", "Turn order");
  root.innerHTML = `<div class="round"></div><div class="order"></div><div class="tools"></div>`;
  document.body.append(root);
  root.addEventListener("click", event => {
    const b = event.target.closest("button"),
      fighter = fighterOf(event);
    if (!b) return;
    if (b.dataset.do) return void safely(b.getAttribute("aria-label"), () => DO[b.dataset.do]());
    if (b.dataset.roll) return void safely("Initiative", () => fighterToRoll(b.dataset.roll, event));
    closePopover();
    visit(fighter?.token, event);
  });
  root.addEventListener("contextmenu", event => {
    event.preventDefault();
    const fighter = fighterOf(event);
    if (!fighter) return;
    if (event.shiftKey) return aimAt(fighter.token, event);
    fighterMenu(event.target.closest("[data-fighter]"), fighter, { roll: fighterToRoll });
  });
  dragging();
  root.addEventListener("pointerover", event => lightUp(fighterOf(event)?.token, event));
  root.addEventListener("pointerleave", event => lightUp(null, event));
  root.addEventListener("pointerdown", e => e.stopPropagation());
  // The wheel goes along the row.
  root.addEventListener(
    "wheel",
    event => {
      event.stopPropagation();
      root.querySelector(".order").scrollLeft += event.deltaY || event.deltaX;
    },
    { passive: true }
  );
}
function fighterToRoll(id, event) {
  const fighter = game.combat.combatants.get(id);
  if (fighter.actor?.hasPlayerOwner && !game.user.isGM) return fighter.actor.rollInitiativeDialog({ event });
  return game.combat.rollInitiative([id]);
}

export function drawStrip() {
  const { combat } = game,
    dead = setting("stripDead"),
    fighters = (combat?.turns ?? []).filter(
      c =>
        c.visible !== false &&
        (!c.hidden || game.user.isGM) &&
        // "out": the monsters are gone already, and a fallen character stays.
        (["show", "out"].includes(dead) ||
          !c.isDefeated ||
          (dead === "gm" && game.user.isGM) ||
          c.id === combat.combatant?.id)
    );
  const on =
    setting("strip") === "combat" &&
    fighters.length > 0 &&
    (combat.started || game.user.isGM || setting("stripBefore"));
  root.hidden = !on;
  document.body.classList.toggle("arc-strip-on", on);
  if (!on) return;
  root.style.zoom = sized("stripSize");
  root.style.setProperty("--rest", setting("restOthers") / 100);
  const at = Math.max(
      0,
      fighters.findIndex(c => c.id === combat.combatant?.id)
    ),
    // Before the fight, in the order of the list.
    order = combat.started ? [...fighters.slice(at), ...fighters.slice(0, at)] : fighters,
    first = order[0]?.id;
  const next = combat.started && at > 0 ? order.length - at : -1;
  const { scrollLeft } = root.querySelector(".order");
  fill(
    root.querySelector(".round"),
    `<button type="button" data-do="tracker" data-tooltip="Open the combat tracker" aria-label="${combat.started ? `Round ${combat.round}` : "Before the fight"}. Open the combat tracker">${combat.started ? `<small>Round</small><b>${combat.round}</b>` : `<small>Ready?</small>`}</button>`
  );
  fill(
    root.querySelector(".order"),
    order
      .map(
        (c, n) =>
          `${n === next ? `<span class="again" data-is="again" data-tooltip="Round ${combat.round + 1}">${combat.round + 1}</span>` : ""}${card(c, combat)}`
      )
      .join("")
  );
  // A new turn: back to whoever acts.
  root.querySelector(".order").scrollLeft = root.dataset.first === first ? scrollLeft : 0;
  root.dataset.first = first;
  fill(root.querySelector(".tools"), game.user.isGM ? tools(combat) : "");
}
/** "Level 5" or "CR 1/2", for whoever may open the sheet. */
export function rankOf(actor) {
  if (!actor?.isOwner) return "";
  const { level, cr } = actor.system.details ?? {},
    parts = { 0.125: "1/8", 0.25: "1/4", 0.5: "1/2" };
  if (actor.type === "character") return level ? `Level ${level}` : "";
  return Number.isFinite(cr) ? `CR ${parts[cr] ?? cr}` : "";
}
/** May this person read the Initiative of this one? */
export const showsInitiative = fighter =>
  fighter.initiative !== null &&
  (game.user.isGM || fighter.isOwner || !!fighter.actor?.hasPlayerOwner || setting("foeInitiative"));
function card(fighter, combat) {
  note(fighter.actor);
  const { actor, token, initiative } = fighter,
    { classes, bar, text } = health(actor, knows(actor, token?.disposition)),
    turn = combat.started && combat.combatant?.id === fighter.id,
    side = sideOf(token),
    colour = colourOf(token, actor);
  const rolls = initiative === null && fighter.isOwner,
    told = showsInitiative(fighter),
    label = [
      `${fighter.name}${turn ? ", acting now" : ""}`,
      colour && SIDE_NAMES[side],
      rankOf(actor),
      told && `Initiative ${Math.floor(initiative)}`,
      text
    ]
      .filter(Boolean)
      .join(". ");
  return `<span class="seat" data-is="${fighter.id}"><button type="button" class="card ${side} ${colour ? "sided" : ""} ${classes} ${turn ? "turn" : ""} ${fighter.isDefeated ? "defeated" : ""} ${fighter.hidden ? "hidden-one" : ""}" ${colour ? `style="--side:${colour}"` : ""} data-fighter="${fighter.id}" ${actor ? `data-actor="${esc(actor.uuid)}"` : ""} draggable="${game.user.isGM && initiative !== null}" data-pop="fighter-${fighter.id}" data-tooltip="${esc(label)}" aria-label="${esc(label)}">
    <img class="face" src="${esc(faceOf(actor, token) ?? fighter.img)}" alt="" draggable="false">${awaited(actor)}${fighter.isDefeated ? `<span class="skull">${icon("skull")}</span>` : ""}${targeted(token) ? cross : ""}
    <span class="marks">${marks(actor, 3)}</span>${bar}${told ? `<span class="count">${Math.floor(initiative)}</span>` : ""}</button>${
      rolls
        ? `<button type="button" class="roll" data-roll="${fighter.id}" aria-label="Roll initiative for ${esc(fighter.name)}">${icon("dice-d20")}</button>`
        : ""
    }</span>`;
}
const tool = (id, i, label) =>
  `<button type="button" data-do="${id}" data-tooltip="${label}" aria-label="${label}">${icon(i)}</button>`;
const tools = combat =>
  combat.started
    ? `${tool("roundBack", "backward-fast", "Previous round")}${tool("back", "backward-step", "Previous turn")}${tool("next", "forward-step", "Next turn")}${tool("roundNext", "forward-fast", "Next round")}${tool("end", "flag-checkered", "End the combat")}`
    : `${tool("all", "users", "Roll for everyone who has no Initiative")}${tool("rest", "dragon", "Roll for the monsters")}${tool("reset", "rotate-left", "Take every Initiative back")}${tool("begin", "play", "Begin the combat")}`;
