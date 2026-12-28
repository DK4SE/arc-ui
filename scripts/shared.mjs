/** Small things every part of the interface uses. */
import { patch } from "./patch.mjs";

export const ID = "arc-ui";
const MARKS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Spell levels, as the slots above the bar name them. */
export const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => MARKS[c]);
export const icon = name => `<i class="fa-solid fa-${name}" inert></i>`;
export const signed = n => (n < 0 ? `−${-n}` : `+${n}`);
/** ARC's door for action bars. */
export const arc = () => globalThis.game?.modules?.get?.("arc-core")?.api?.ui;
/** What counts on this screen: the GM's choice for the whole table comes before one's own. */
export const setting = key => game.settings.get(ID, "table")?.[key] ?? game.settings.get(ID, key);

/** What dnd5e turns into its card of an item. */
export const CARD = "dnd5e2 dnd5e-tooltip item-tooltip document-tooltip";
export const cardOf = uuid =>
  `<section class="loading" data-uuid="${esc(uuid)}"><i class="fas fa-spinner fa-spin-pulse" inert></i></section>`;
/** dnd5e's own card for an item or effect, as a tooltip. */
export const rich = (uuid, direction = "UP") =>
  `data-tooltip-html="${esc(cardOf(uuid))}" data-tooltip-class="${CARD}" data-tooltip-direction="${direction}"`;

export const percent = (part, whole) => Math.max(0, Math.min(100, (100 * (part ?? 0)) / (whole || 1)));
/** A bar that fills up, and behind it a paler one that follows: what was just lost stays in sight for a moment. */
export const gauge = (part, whole) => {
  const at = `style="--at:${percent(part, whole) / 100}"`;
  return `<i class="lost" ${at}></i><span class="left" ${at}></span>`;
};

/** Writes one part of a panel, and only what is different: scrolling, focus and movement survive. */
const written = new WeakMap();
export function fill(element, html) {
  if (!element || written.get(element) === html) return;
  // Under the mouse while it changes: its tooltip says the new thing.
  const tooltip = globalThis.game?.tooltip,
    under = tooltip?.element && element.contains(tooltip.element) ? tooltip.element : null,
    says = () => `${under.dataset.tooltip} ${under.dataset.tooltipHtml}`,
    said = under && says();
  patch(element, html);
  if (under?.isConnected && says() !== said) tooltip.activate(under);
  written.set(element, html);
}

/** Say it to the person and to the console, and go on. */
export async function safely(what, job) {
  try {
    return await job();
  } catch (err) {
    console.error(`${ID} | ${what}`, err);
    ui.notifications.error(`${what}: something went wrong. See the console (F12).`);
  }
}

/** The token on the map that stands for an actor. */
export const tokenFor = actor => actor?.token ?? actor?.getActiveTokens?.(false, true)[0] ?? null;

/** Click on a portrait: the target of what is being aimed, else select the token and look at it. */
export function visit(token, event) {
  if (!token) return;
  if (arc()?.pick?.(token, event)) return;
  const object = token.object;
  if (!object) return;
  if (token.isOwner) object.control({ releaseOthers: true });
  if (object.visible) canvas.animatePan(object.center);
}
/** Right click on a portrait: target it, or stop targeting it. */
export function aimAt(token, event) {
  const object = token?.object;
  if (object?.visible) object.setTarget(!object.isTargeted, { releaseOthers: !event.shiftKey });
}
export const look = token => canvas.animatePan({ x: token.object.center.x, y: token.object.center.y });
/** Everybody at the table sees where it is. */
export const pingAt = token => canvas.ping(token.object.center);
/** Light the token up on the map while the mouse is on its portrait. */
let lit = null;
export function lightUp(token, event) {
  const object = token?.object?.visible ? token.object : null;
  if (object === lit) return;
  lit?._onHoverOut?.(event);
  lit = object;
  lit?._onHoverIn?.(event, { hoverOutOthers: true });
}
