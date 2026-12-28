/**
 * The window for a roll that somebody asks for: the die in the middle, the goal above, the bonus below.
 * It shows and asks; dnd5e does the rolling, so its cards, its dice and its rules stay as they are.
 */
import { setting, esc, icon, signed, safely, arc } from "./shared.mjs";
import { WAYS, helpers, askFor, lend } from "./aid.mjs";

const SPIN = 900,
  /** How long the result stays when nobody closes it. */
  STAYS = 7000;
const waiting = [];
let root = null;

/** May this person see the goal? As dnd5e's own setting says. `gmAsks`: the GM set it. */
export function showsGoal(gmAsks = true) {
  if (game.user.isGM) return true;
  const mode = game.settings.get("dnd5e", "challengeVisibility");
  return mode === "all" || (mode === "player" && !gmAsks);
}
/** How it went, without telling a goal that is not shown. */
export function outcome(roll, dc, goalShown) {
  if (!roll) return { text: "", tone: "" };
  // A blind roll is for the GM alone.
  if (roll.parent?.isContentVisible === false)
    return { text: "Rolled. The GM knows how it went.", tone: "", secret: true };
  if (!goalShown || !Number.isFinite(dc)) return { text: "Rolled", tone: "" };
  return roll.total >= dc ? { text: "Success", tone: "good" } : { text: "Failure", tone: "bad" };
}

/**
 * @param {object} asked
 * @param {Actor} asked.actor
 * @param {string} asked.title      "Dexterity saving throw"
 * @param {number} [asked.dc]
 * @param {number} [asked.modifier] what the sheet adds
 * @param {string[]} [asked.bonus]  what the rules add beyond it
 * @param {boolean} [asked.advantage]
 * @param {boolean} [asked.disadvantage]
 * @param {string} [asked.skill]    allies who are good at it can help, outside a fight
 * @param {Function} [asked.settle] (total) => the total after what the creature can still add to a failure
 * @param {Function} asked.roll     ({ advantage, disadvantage, parts }) => the roll
 * @returns {Promise<object|null>}  the roll, or null when the window was closed
 */
export function askRoll(asked) {
  return new Promise(resolve => {
    waiting.push({ ...asked, resolve });
    if (waiting.length === 1) next();
  });
}
function next() {
  root?.remove();
  root = null;
  if (waiting.length) draw(waiting[0]);
}
function leave(answer = null) {
  waiting.shift()?.resolve(answer);
  next();
}

const FACETS = `<svg viewBox="0 0 100 110" aria-hidden="true"><path class="edge" d="M50 3 95 29v52L50 107 5 81V29Z"/>
  <path class="facet" d="M50 3 22 74h56ZM5 29l17 45M95 29 78 74M5 29 50 3l45 26M5 81l17-7 28 33 28-33 17 7"/></svg>`;

const leaningOf = ({ advantage, disadvantage }) =>
  !!advantage === !!disadvantage ? "normal" : advantage ? "advantage" : "disadvantage";
/** What changes when somebody helps: the bonus, the way it leans, and who else could. */
function dress(box, asked) {
  const { modifier, bonus = [] } = asked,
    leaning = leaningOf(asked),
    offers = helpers(asked.actor, asked.skill, asked.helped);
  box.querySelector(".chips").innerHTML = [
    Number.isFinite(modifier) ? `<span><b>${signed(modifier)}</b> from the sheet</span>` : "",
    ...bonus.map(b => `<span><b>${esc(b)}</b></span>`),
    leaning === "normal"
      ? ""
      : `<span class="${leaning}">${leaning === "advantage" ? "Advantage" : "Disadvantage"}</span>`
  ].join("");
  const how = (id, label) =>
    `<button type="button" data-how="${id}" class="${id === leaning ? "leaning" : ""}">${label}</button>`;
  box.querySelector("footer").innerHTML =
    how("disadvantage", "Disadvantage") + how("normal", "Roll") + how("advantage", "Advantage");
  box.querySelector(".die").dataset.how = leaning;
  box.offers = offers;
  box.querySelector(".aid").innerHTML = offers.length
    ? `<button type="button" data-aid="open">${icon("handshake-angle")} Ask for help</button>`
    : "";
}
/** First who could help, then the question to that player. */
async function seekAid(box, asked, choice) {
  const place = box.querySelector(".aid");
  if (choice === "open")
    return void (place.innerHTML = box.offers
      .map(
        ({ actor, way }, n) =>
          `<button type="button" data-aid="${n}"><img src="${esc(actor.img)}" alt="">${esc(actor.name)}: ${WAYS[way].label} <small>${WAYS[way].gives}</small></button>`
      )
      .join(""));
  const offer = box.offers[Number(choice)];
  place.innerHTML = `<small>Asking ${esc(offer.actor.name)}…</small>`;
  const yes = await safely("Asking for help", () => askFor(offer, asked.actor, asked.title));
  // Rolled or closed while the other player was thinking.
  if (box !== root || box.dataset.state) return;
  if (yes) Object.assign(asked, lend(asked, offer));
  dress(box, asked);
  if (!yes)
    box
      .querySelector(".aid")
      .insertAdjacentHTML("beforeend", `<small>${esc(offer.actor.name)} does not help this time.</small>`);
}

function draw(asked) {
  const { actor, title, dc, gmAsks } = asked,
    goal = Number.isFinite(dc) && showsGoal(gmAsks);
  root = Object.assign(document.createElement("section"), { id: "arc-roll", className: "arc-ui" });
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-labelledby", "arc-roll-title");
  root.innerHTML = `<button type="button" class="close" data-close aria-label="Close without rolling">${icon("xmark")}</button>
    <header><img src="${esc(actor.img)}" alt=""><div><small>${esc(actor.name)}</small><h3 id="arc-roll-title">${esc(title)}</h3></div></header>
    ${goal ? `<p class="goal"><small>Difficulty Class</small><b>${Number(dc)}</b></p>` : ""}
    <button type="button" class="die" data-how="normal" aria-label="Roll">${FACETS}<b>20</b></button>
    <div class="chips"></div>
    <div class="aid"></div>
    <p class="said" role="status"></p>
    <label class="extra">Extra bonus <input type="text" placeholder="1d4" maxlength="40" autocomplete="off"></label>
    <footer></footer>
    ${waiting.length > 1 ? `<small class="more">${waiting.length - 1} more after this one</small>` : ""}`;
  document.body.append(root);
  const box = root;
  dress(box, asked);
  box.addEventListener("click", event => {
    const b = event.target.closest("button");
    if (!b || box.dataset.state === "rolling") return;
    if ("close" in b.dataset || box.dataset.state === "done") return leave(box.answer ?? null);
    if (b.dataset.aid) return void seekAid(box, asked, b.dataset.aid);
    if (b.dataset.how) roll(box, asked, b.dataset.how);
  });
  box.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape" && box.dataset.state !== "rolling") leave(box.answer ?? null);
    if (event.key === "Enter" && event.target.matches("input")) roll(box, asked, leaningOf(asked));
  });
  for (const n of ["pointerdown", "wheel"]) box.addEventListener(n, e => e.stopPropagation(), { passive: true });
  box.querySelector(".die").focus();
}

async function roll(box, asked, how) {
  if (box.dataset.state) return;
  const extra = box.querySelector(".extra input").value.trim();
  if (extra && !Roll.validate(extra))
    return void (box.querySelector(".said").textContent = `“${extra}” is not a bonus.`);
  box.dataset.state = "rolling";
  const face = box.querySelector(".die b"),
    quick = matchMedia("(prefers-reduced-motion: reduce)").matches,
    turning = quick ? 0 : setInterval(() => (face.textContent = 1 + Math.floor(Math.random() * 20)), 70);
  const [result] = await Promise.all([
    safely(asked.title, () => asked.roll({ [how]: true, parts: [...(asked.lent ?? []), ...(extra ? [extra] : [])] })),
    new Promise(done => setTimeout(done, quick ? 0 : SPIN))
  ]);
  clearInterval(turning);
  // Closed, or taken away, in the meantime.
  if (box !== root) return;
  if (!result) return leave(null);
  box.answer = result;
  tell(box, result, asked);
}
function tell(box, result, asked) {
  const { dc, gmAsks } = asked,
    { text, tone, secret } = outcome(result, dc, showsGoal(gmAsks)),
    natural = result.d20?.total,
    rest = result.total - natural;
  box.dataset.state = "done";
  box.dataset.tone = tone;
  box.dataset.face = secret ? "" : natural === 20 ? "best" : natural === 1 ? "worst" : "";
  box.querySelector(".die b").textContent = secret ? "?" : (natural ?? result.total);
  box.querySelector(".said").innerHTML = secret
    ? esc(text)
    : `<b>${result.total}</b>${Number.isFinite(rest) && rest ? `<small>${natural} ${rest < 0 ? "−" : "+"} ${Math.abs(rest)}</small>` : ""}<strong>${text}</strong>`;
  const go = Object.assign(document.createElement("button"), { type: "button", textContent: "Continue" });
  go.dataset.close = "";
  // Whoever waits for the roll goes on now; the window is only for reading.
  asked.resolve(result);
  const closes = setTimeout(() => box === root && leave(), STAYS);
  box.querySelector("footer").replaceChildren(go);
  go.focus();
  // A failure that is known may still be turned around. The question comes in a window of its own.
  if (tone === "bad" && asked.settle) {
    clearTimeout(closes);
    turnAround(box, result.total, asked);
  }
}
async function turnAround(box, total, asked) {
  // The question of ARC opens in the middle too: this window makes room for it.
  box.classList.add("aside");
  const now = await safely(asked.title, () => asked.settle(total));
  if (box !== root) return;
  box.classList.remove("aside");
  setTimeout(() => box === root && leave(), STAYS);
  if (!Number.isFinite(now) || now === total) return;
  const made = now >= asked.dc;
  box.dataset.tone = made ? "good" : "bad";
  box.querySelector(".said").innerHTML =
    `<b>${now}</b><small>was ${total}</small><strong>${made ? "Success" : "Failure"}</strong>`;
}

/* The saves that ARC asks a player for */

const abilityName = id => CONFIG.DND5E.abilities[id]?.label ?? id;
const numberOf = v => Number(v?.value ?? v) || 0;
export const rollSave = ({ actor, ability, ...asked }) =>
  setting("rollWindow")
    ? askRoll({
        ...asked,
        actor,
        title: `${abilityName(ability)} saving throw`,
        modifier: numberOf(actor.system.abilities?.[ability]?.save)
      })
    : asked.roll({ configure: true });

/* The rolls that the GM asks for: dnd5e's own request cards */

/** dnd5e asks for saves and skills. A plain ability check is ours. */
export const CHECK = "arc-check";
export function registerRequests() {
  CONFIG.DND5E.requests[CHECK] = async (actor, request, config, { event } = {}) => {
    const data = { flags: { dnd5e: { requestResult: { actorUuid: actor.uuid, requestId: request.id } } } },
      [made] = (await actor.rollAbilityCheck({ ...config, event }, {}, { data })) ?? [];
    return made?.parent ?? null;
  };
  Hooks.on("createChatMessage", message => void answer(message));
}
const KINDS = {
  save: {
    title: ({ ability }) => `${abilityName(ability)} saving throw`,
    modifier: (actor, { ability }) => numberOf(actor.system.abilities?.[ability]?.save),
    method: "rollSavingThrow"
  },
  skill: {
    title: ({ skill }) => CONFIG.DND5E.skills[skill]?.label ?? skill,
    modifier: (actor, { skill }) => actor.system.skills?.[skill]?.total,
    method: "rollSkill"
  },
  [CHECK]: {
    title: ({ ability }) => `${abilityName(ability)} check`,
    modifier: (actor, { ability }) => actor.system.abilities?.[ability]?.mod,
    method: "rollAbilityCheck"
  }
};
/** Who rolls for it: its players that are here, else the GM. */
export function rolls(actor, user = null) {
  if (user) return user === game.user || user === game.user.id;
  const players = game.users.filter(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
  return players.length ? players.includes(game.user) : game.users.activeGM === game.user;
}
async function answer(message) {
  const { type, system } = message,
    kind = KINDS[system?.handler];
  if (type !== "request" || !kind || !setting("rollWindow")) return;
  const mine = system.targets
    .filter(t => !t.result)
    .map(t => ({ ...t, actor: fromUuidSync(t.actor) }))
    .filter(t => t.actor?.isOwner && rolls(t.actor, t.user));
  await Promise.all(mine.map(({ actor }) => askRoll(fromRequest(message, kind, actor))));
}
function fromRequest(message, kind, actor) {
  const config = message.system.data ?? {},
    dc = config.target === undefined || config.target === null || config.target === "" ? NaN : Number(config.target);
  return {
    actor,
    title: kind.title(config),
    dc,
    modifier: Number(kind.modifier(actor, config) ?? NaN),
    advantage: !!config.advantage,
    disadvantage: !!config.disadvantage,
    gmAsks: message.author?.isGM !== false,
    skill: config.skill,
    // Bardic Inspiration and the like, as ARC knows them. They are for checks here: it asks for its saves itself.
    ...(kind === KINDS.save
      ? {}
      : { settle: total => arc().settleCheck(actor, { skill: config.skill, ability: config.ability, dc, total }) }),
    async roll({ advantage, disadvantage, parts }) {
      const already = game.messages.get(message.id)?.system.targets.find(t => t.actor === actor.uuid)?.result;
      // Rolled from the card while this was open.
      if (already) {
        ui.notifications.info(`${actor.name} rolled this already.`);
        return null;
      }
      const options = { ...(advantage && { advantage: true }), ...(disadvantage && { disadvantage: true }) },
        data = { flags: { dnd5e: { requestResult: { actorUuid: actor.uuid, requestId: message.id } } } };
      const made = await actor[kind.method](
        { ...config, rolls: [{ parts, data: {}, options }] },
        { configure: false },
        { data }
      );
      return made?.[0] ?? null;
    }
  };
}

/** The GM asks: a card for these creatures. Each player gets the window. */
export function request(actors, { kind, id, dc }) {
  const { title } = KINDS[kind],
    data = { ...(kind === "skill" ? { skill: id } : { ability: id }), ...(Number.isFinite(dc) ? { target: dc } : {}) };
  return ChatMessage.implementation.create({
    type: "request",
    flavor: title(data),
    speaker: ChatMessage.implementation.getSpeaker({ user: game.user }),
    system: {
      button: { icon: "fa-solid fa-dice-d20", label: title(data) },
      data,
      handler: kind,
      targets: actors.map(a => ({ actor: a.uuid }))
    }
  });
}
