/** The party, as a column of portraits, each with its companions below. */
import { ID, setting, esc, icon, fill, tokenFor, visit, aimAt, lightUp, look, pingAt, safely } from "./shared.mjs";
import { sized } from "./size.mjs";
import { popover } from "./popover.mjs";
import { list } from "./fighter-menu.mjs";
import { faceOf, still, knows, health, marks, targeted, cross, facts, about } from "./portrait.mjs";
import { awaited } from "./waiting.mjs";
import { note } from "./flash.mjs";

let root = null,
  shown = new Map();

/** Who belongs to the party, as the setting says. */
const WHO = {
  /** dnd5e's primary party, and the players' characters on this scene. */
  auto: ({ party, here }) => [...party, ...here.filter(a => a.type === "character" && a.hasPlayerOwner)],
  assigned: () => [...game.users].filter(u => !u.isGM).map(u => u.character),
  primary: ({ party }) => party,
  // What a player owns beside their character is a companion, when those are shown.
  owned: ({ party, here }) =>
    here.filter(a => a.hasPlayerOwner && (!setting("companions") || a.type === "character" || party.includes(a)))
};
/** As the GM dragged them; who was never dragged comes after them. */
export function inOrder(actors, order = []) {
  const at = a => (order.includes(a.id) ? order.indexOf(a.id) : order.length);
  return [...actors].sort((a, b) => at(a) - at(b));
}
export function members() {
  const party = [...(game.actors.party?.system.members ?? [])].map(m => m.actor ?? m).filter(Boolean),
    here = [...(canvas.scene?.tokens ?? [])].map(t => t.actor).filter(Boolean);
  const found = (WHO[setting("partyWho")] ?? WHO.auto)({ party, here }).filter(a => a?.system?.attributes?.hp),
    all = inOrder([...new Map(found.map(a => [a.id, a])).values()], setting("partyOrder"));
  return setting("partyHere") ? all.filter(a => playersOf(a).some(u => u.active)) : all;
}
/** Whose character it is; else everyone who may play it. */
function playersOf(actor) {
  const people = [...game.users].filter(u => !u.isGM),
    own = people.filter(u => u.character?.id === actor.id);
  return own.length ? own : people.filter(u => actor.testUserPermission(u, "OWNER"));
}
/** The players of this character who asked for a word. */
const raisedBy = actor =>
  [...game.users].filter(u => u.character?.id === actor.id && u.active && u.getFlag(ID, "hand"));
export const raiseHand = (user = game.user) => user.setFlag(ID, "hand", !user.getFlag(ID, "hand"));

/** Right click on a portrait: [id, icon, label]. */
export function choices({ actor, token }) {
  const object = token?.object?.visible ? token.object : null,
    mine = game.user.character?.id === actor.id,
    { inspiration } = actor.system.attributes ?? {};
  return [
    object && ["target", "crosshairs", object.isTargeted ? "Stop targeting" : "Target"],
    object && ["look", "eye", "Look at it"],
    object && ["ping", "bullseye", "Ping it for everyone"],
    actor.testUserPermission(game.user, "LIMITED") && ["sheet", "address-card", "Open the sheet"],
    mine && ["hand", "hand", game.user.getFlag(ID, "hand") ? "Lower your hand" : "Raise your hand"],
    game.user.isGM && raisedBy(actor).length > 0 && ["lower", "hand", "Lower the hand"],
    game.user.isGM &&
      actor.type === "character" && [
        "inspire",
        "star",
        inspiration ? "Take Heroic Inspiration back" : "Give Heroic Inspiration"
      ]
  ].filter(Boolean);
}
function personMenu(anchor, person) {
  const { actor, token } = person,
    run = {
      target: event => aimAt(token, event),
      look: () => look(token),
      ping: () => pingAt(token),
      sheet: () => actor.sheet.render(true),
      hand: () => raiseHand(),
      lower: () => Promise.all(raisedBy(actor).map(u => raiseHand(u))),
      inspire: () => actor.update({ "system.attributes.inspiration": !actor.system.attributes.inspiration })
    };
  popover(anchor, `<h4>${esc(token?.name ?? actor.name)}</h4>${list(choices(person))}`, {
    pick: ({ dataset: d }, event) => void safely(actor.name, () => run[d.do](event))
  });
}

export function createParty() {
  root = Object.assign(document.createElement("section"), { id: "arc-party", className: "arc-ui", hidden: true });
  root.setAttribute("aria-label", "Party");
  root.innerHTML = `<button type="button" class="fold"></button><div class="cards"></div>`;
  document.body.append(root);
  const of = event => shown.get(event.target.closest("[data-id]")?.dataset.id) ?? {};
  root.addEventListener("click", event => {
    if (event.target.closest(".fold")) return void game.settings.set(ID, "partyFolded", !setting("partyFolded"));
    const { actor, token } = of(event);
    if (!actor) return;
    if (token) visit(token, event);
    else if (actor.testUserPermission(game.user, "LIMITED")) actor.sheet.render(true);
  });
  root.addEventListener("dblclick", event => {
    const { actor } = of(event);
    if (actor?.testUserPermission(game.user, "LIMITED")) actor.sheet.render(true);
  });
  root.addEventListener("contextmenu", event => {
    event.preventDefault();
    const person = of(event);
    if (!person.actor) return;
    if (event.shiftKey) return aimAt(person.token, event);
    personMenu(event.target.closest("[data-id]"), person);
  });
  dragging();
  root.addEventListener("pointerover", event => lightUp(of(event).token, event));
  root.addEventListener("pointerleave", event => lightUp(null, event));
  root.addEventListener("pointerdown", e => e.stopPropagation());
}

/** The ids after one of them was dropped on the place of another. */
export function moved(ids, id, to) {
  const from = ids.indexOf(id),
    at = ids.indexOf(to),
    rest = ids.filter(other => other !== id);
  if (from < 0 || at < 0 || from === at) return ids;
  rest.splice(at, 0, id);
  return rest;
}
/** The GM puts the portraits in order. A companion stays with its owner. */
function dragging() {
  let from = null;
  const over = event => event.target.closest?.("[data-id][draggable=true]"),
    clear = () => root.querySelector(".over")?.classList.remove("over");
  root.addEventListener("dragstart", event => {
    from = over(event)?.dataset.id ?? null;
    if (from) event.dataTransfer.setData("text/plain", JSON.stringify({ type: "arc-party", id: from }));
  });
  root.addEventListener("dragover", event => {
    clear();
    if (!from || !over(event)) return;
    event.preventDefault();
    over(event).classList.add("over");
  });
  root.addEventListener("drop", event => {
    const to = over(event)?.dataset.id,
      id = from;
    clear();
    if (!id || !to) return;
    event.preventDefault();
    event.stopPropagation();
    safely("Party", () =>
      game.settings.set(
        ID,
        "partyOrder",
        moved(
          members().map(a => a.id),
          id,
          to
        )
      )
    );
  });
  root.addEventListener("dragend", () => {
    from = null;
    clear();
  });
}

/** Whose companion is it? What a spell of theirs summoned, or what the player of that character also plays. */
export function masterOf(actor, party) {
  const origin = actor.flags?.dnd5e?.summon?.origin ?? "";
  const summoner = party.find(m => origin.startsWith(`${m.uuid}.`));
  if (summoner || actor.type === "character") return summoner ?? null;
  const players = game.users.filter(u => !u.isGM && u.character && actor.testUserPermission(u, "OWNER"));
  // Shared by several players, it is nobody's.
  return players.length === 1 ? (party.find(m => m.id === players[0].character.id) ?? null) : null;
}
function companions(party) {
  const out = new Map();
  if (!setting("companions")) return out;
  for (const token of canvas.scene?.tokens ?? []) {
    const { actor } = token;
    if (!actor?.system?.attributes?.hp || party.includes(actor) || (token.hidden && !token.isOwner)) continue;
    const master = masterOf(actor, party);
    if (master) out.set(master.id, [...(out.get(master.id) ?? []), token]);
  }
  return out;
}
export function drawParty() {
  const fight = !!game.combat?.started,
    shows = { always: true, combat: fight, peace: !fight }[setting("party")],
    actors = shows ? members() : [];
  root.hidden = !actors.length;
  if (!actors.length) return;
  const pets = companions(actors);
  shown = new Map([
    ...actors.map(a => [a.id, { actor: a, token: tokenFor(a) }]),
    ...[...pets.values()].flat().map(t => [t.id, { actor: t.actor, token: t }])
  ]);
  root.style.zoom = sized("partySize");
  root.style.setProperty("--rest", setting("restOthers") / 100);
  root.classList.toggle("right", setting("partySide") === "right");
  const folded = setting("partyFolded"),
    says = folded ? "Show the party" : "Fold the party away";
  root.classList.toggle("folded", folded);
  const fold = root.querySelector(".fold");
  fill(fold, icon(folded ? "users" : "chevron-up"));
  Object.assign(fold.dataset, { tooltip: says });
  fold.setAttribute("aria-label", says);
  fold.setAttribute("aria-expanded", String(!folded));
  fill(
    root.querySelector(".cards"),
    actors
      .map(a => {
        const mine = pets.get(a.id) ?? [];
        return `${card(a.id)}${mine.length ? `<div class="pets" data-is="pets-${a.id}">${mine.map(t => card(t.id, true)).join("")}</div>` : ""}`;
      })
      .join("")
  );
}
/** What is written on a portrait: the death saves of who is dying, or else Armor Class and Concentration. */
function extras(actor, down) {
  const { death } = actor.system.attributes,
    told = game.user.isGM || actor.isOwner || setting("deathSaves");
  if (down && told && death && (death.success || death.failure))
    return `<span class="fate"><b class="good">${death.success}</b><b class="bad">${death.failure}</b></span>`;
  if (!setting("partyMore")) return "";
  const { ac, holds } = facts(actor);
  return `${ac ? `<span class="armor">${icon("shield")}<b>${ac}</b></span>` : ""}${holds ? `<span class="held">C</span>` : ""}`;
}
function card(id, pet = false) {
  const { actor, token } = shown.get(id),
    { classes, bar, text, count } = health(actor, knows(actor, token?.disposition)),
    turn =
      game.combat?.started && (pet ? game.combat.combatant?.tokenId === id : game.combat.combatant?.actor?.id === id),
    name = token?.name ?? actor.name,
    look = [classes, turn && "turn", token?.object?.controlled && "mine", !token && "away", pet && "pet"];
  note(actor);
  return `<button type="button" class="card ${look.filter(Boolean).join(" ")}" data-id="${id}" data-actor="${esc(actor.uuid)}" draggable="${!pet && game.user.isGM}" data-is="${id}" data-pop="person-${id}" data-tooltip-html="${esc(about(actor, { name, text, away: !token }))}" data-tooltip-class="arc-tip" data-tooltip-direction="RIGHT" aria-label="${esc(`${name}. ${text}`)}">
    <img class="face" src="${esc((pet && still(token.texture?.src)) || faceOf(actor, token))}" alt="" draggable="false">${awaited(actor)}${!pet && raisedBy(actor).length ? `<span class="raised">${icon("hand")}</span>` : ""}${pet ? "" : extras(actor, classes.includes("down"))}${targeted(token) ? cross : ""}
    ${pet ? "" : `<span class="marks">${marks(actor)}</span>`}${bar}${count && !pet ? `<b class="count">${count}</b>` : ""}</button>`;
}
