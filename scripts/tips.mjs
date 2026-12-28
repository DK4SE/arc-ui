/** What a button says under the mouse: a few words, and dnd5e's whole card while Alt is held. */
import { arc, esc, cardOf, CARD, setting } from "./shared.mjs";

const UNITS = { self: "Self", touch: "Touch", ft: "ft", mi: "mi", m: "m", km: "km" };
/** "5 ft", "150/600 ft", "Self". Empty when there is nothing to say. */
export function rangeOf(activity) {
  // An import writes "self" on every feature of a monster. What its text says is better.
  const said = arc()?.saysWhom?.(activity),
    feet = said?.feet ?? said?.around;
  if (Number.isFinite(feet)) return `${feet} ft`;
  const own = activity?.range?.units || activity?.range?.value ? activity.range : activity?.item?.system?.range,
    { value, long, reach, units } = own ?? {},
    unit = UNITS[units] ?? "";
  if (units === "self" || units === "touch") return unit;
  if (!unit) return "";
  if (Number(value) > 0) return `${value}${Number(long) > 0 ? `/${long}` : ""} ${unit}`;
  return Number(reach) > 0 ? `${reach} ${unit}` : "";
}
/** "1d8 + 3 Slashing, 1d6 Fire", as dnd5e reads it from the sheet. */
export const damageOf = activity =>
  [...(activity?.labels?.damage ?? [])]
    .map(d => d?.label ?? d?.formula ?? "")
    .filter(Boolean)
    .join(", ");
/** How long it lasts. Nothing for what is over at once. */
export function durationOf(activity) {
  const { units } = activity?.duration ?? {},
    said = activity?.labels?.duration ?? "";
  return !units || units === "inst" ? "" : String(said);
}
/** What was put on the thing: a spell on a blade, an oil. */
const enchantedBy = activity =>
  [...(activity?.item?.effects ?? [])]
    .filter(e => e.type === "enchantment" && e.isAppliedEnchantment && !e.disabled)
    .map(e => e.name);
const against = reasons =>
  reasons.length ? `<ul class="arc-against">${reasons.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : "";
/** `load`: what a weapon has to shoot. */
export function tipOf(entry, reasons = [], load = "") {
  const line = [
      entry.hint,
      entry.level > 0 && `Level ${entry.level}${entry.higher ? " or higher" : ""}`,
      entry.concentration && "Concentration",
      rangeOf(entry.activity),
      durationOf(entry.activity)
    ]
      .filter(Boolean)
      .join(" · "),
    harm = damageOf(entry.activity),
    magic = enchantedBy(entry.activity),
    keys = entry.uuid ? "Alt: details · T or middle click: pin" : "",
    html = `<b>${esc(entry.name)}</b>${line ? `<span>${esc(line)}</span>` : ""}${harm ? `<span>${esc(harm)}</span>` : ""}${load ? `<span>${esc(load)}</span>` : ""}${magic.length ? `<span>Enchanted: ${esc(magic.join(", "))}</span>` : ""}${against(reasons)}${keys ? `<small>${keys}</small>` : ""}`;
  const whole = entry.uuid && setting("wholeTips"),
    shown = whole ? cardOf(entry.uuid) : html;
  return `data-tooltip-html="${esc(shown)}" data-tooltip-class="${whole ? CARD : "arc-tip"}" data-tooltip-direction="UP" ${entry.uuid ? `data-card="${esc(entry.uuid)}"` : ""} ${reasons.length ? `data-tooltip-extras="${esc(against(reasons))}"` : ""}`;
}
export function tellMore(root) {
  let over = null,
    whole = false;
  root.addEventListener("pointerover", e => {
    over = e.target.closest("[data-card]");
    whole = false;
  });
  root.addEventListener("pointerleave", () => (over = null));
  document.addEventListener("keydown", e => {
    if (e.key !== "Alt" || whole || !over?.isConnected) return;
    whole = true;
    // Alone, Alt would open the menu of the browser.
    e.preventDefault();
    game.tooltip.activate(over, { html: cardOf(over.dataset.card), cssClass: CARD, direction: "UP" });
  });
  // Elsewhere T is Foundry's key for a target. Here it pins what is under the mouse.
  document.addEventListener(
    "keydown",
    e => {
      if (e.code !== "KeyT" || e.ctrlKey || e.metaKey || e.repeat || !over?.isConnected) return;
      if (e.target.closest?.("input, textarea, [contenteditable]") || game.tooltip.element !== over) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      game.tooltip.lockTooltip();
    },
    true
  );
  document.addEventListener("keyup", e => {
    if (e.key !== "Alt" || !whole) return;
    whole = false;
    if (over?.isConnected) game.tooltip.activate(over);
  });
}
