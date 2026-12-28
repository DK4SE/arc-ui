/** Right click on somebody in the turn order. */
import { esc, icon, safely, aimAt, look, pingAt } from "./shared.mjs";
import { popover } from "./popover.mjs";

/** What this person may do with a fighter: [id, icon, label]. */
export function choices(fighter, combat, user = game.user) {
  const { actor, token } = fighter,
    object = token?.object?.visible ? token.object : null,
    now = combat.started && combat.combatant?.id === fighter.id;
  return [
    object && ["target", "crosshairs", object.isTargeted ? "Stop targeting" : "Target"],
    object && ["look", "eye", "Look at it"],
    object && ["ping", "bullseye", "Ping it for everyone"],
    actor?.testUserPermission(user, "LIMITED") && ["sheet", "address-card", "Open the sheet"],
    fighter.isOwner && fighter.initiative === null && ["roll", "dice-d20", "Roll Initiative"],
    ...(user.isGM
      ? [
          combat.started && !now && ["turn", "play", "Give it the turn"],
          fighter.initiative !== null && ["change", "arrow-down-9-1", "Change the Initiative"],
          [
            "hide",
            fighter.hidden ? "eye" : "eye-slash",
            fighter.hidden ? "Show to the players" : "Hide from the players"
          ],
          ["defeat", "skull", fighter.isDefeated ? "Not defeated" : "Defeated"],
          ["remove", "trash", "Remove from the combat"]
        ]
      : [])
  ].filter(Boolean);
}
export const list = rows =>
  `<div class="list">${rows.map(([id, i, label]) => `<button type="button" data-do="${id}">${icon(i)}<span>${esc(label)}</span></button>`).join("")}</div>`;

export function fighterMenu(anchor, fighter, { roll }) {
  const { combat } = fighter,
    title = `<h4>${esc(fighter.name)}</h4>`;
  const run = {
    target: event => aimAt(fighter.token, event),
    look: () => look(fighter.token),
    ping: () => pingAt(fighter.token),
    sheet: () => fighter.actor.sheet.render(true),
    roll: event => roll(fighter.id, event),
    turn: () => combat.update({ turn: combat.turns.findIndex(c => c.id === fighter.id) }),
    hide: () => fighter.update({ hidden: !fighter.hidden }),
    /** As the button of Foundry's own list does. */
    defeat: async () => {
      const defeated = !fighter.isDefeated;
      await fighter.update({ defeated });
      await fighter.actor?.toggleStatusEffect(CONFIG.specialStatusEffects.DEFEATED, {
        overlay: true,
        active: defeated
      });
    }
  };
  /** The two that ask something first. */
  const steps = {
    change: () => {
      const box = popover(
        anchor,
        `${title}<div class="health"><input type="number" step="any" value="${Number(fighter.initiative)}" aria-label="Initiative">
          <button type="button" data-do="set">${icon("check")} Set</button><button type="button" data-do="again">${icon("dice-d20")} Roll again</button></div>`,
        {
          next: true,
          pick: button =>
            void safely("Initiative", () => {
              if (button.dataset.do === "again") return combat.rollInitiative([fighter.id]);
              const n = parseFloat(box.querySelector("input").value);
              return Number.isFinite(n) ? combat.setInitiative(fighter.id, n) : null;
            })
        }
      );
    },
    remove: () => {
      popover(
        anchor,
        `${title}<p>It leaves this combat. Its token stays on the map.</p>${list([["yes", "trash", "Remove"]])}`,
        { next: true, pick: () => void safely("Combat", () => fighter.delete()) }
      );
    }
  };
  popover(anchor, `${title}${list(choices(fighter, combat))}`, {
    pick: ({ dataset: d }, event) => {
      if (!steps[d.do]) return void safely(fighter.name, () => run[d.do](event));
      steps[d.do]();
      return true;
    }
  });
}
