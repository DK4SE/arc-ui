/** The arrows and bolts of a weapon, on its button: how many are left, and which the next shot takes. */
import { arc, esc, icon, safely } from "./shared.mjs";
import { popover } from "./popover.mjs";

const MOST = 999;
const chosenOf = ({ list, chosen }) => list.find(o => o.item.id === chosen) ?? null;

/** The weapon attacks, each with what it has to shoot. */
export const loaded = attacks => attacks.map(a => ({ ...a, ammo: arc().ammunition(a.activity) }));
/** "Arrow: 12 left". Empty for a weapon that takes none. */
export function loadOf(ammo) {
  if (!ammo) return "";
  const now = chosenOf(ammo);
  return ammo.none
    ? "Without ammunition"
    : now
      ? `${now.item.name}: ${now.quantity} left`
      : "No ammunition left for it.";
}
export function chip(ammo) {
  if (!ammo) return "";
  const now = chosenOf(ammo),
    { img } = (now ?? ammo.list[0]).item,
    left = ammo.none ? "–" : now ? Math.min(now.quantity, MOST) : 0;
  return `<span class="ammo ${ammo.out ? "out" : ""}"><img src="${esc(img)}" alt="" draggable="false">${left}</span>`;
}
/** dnd5e remembers it in this place, and its own window shows the same choice. */
const load = ({ item, id }, ammunition) => item.update({ [`flags.dnd5e.last.${id}.ammunition`]: ammunition });

export function chooseAmmo(anchor, { activity, ammo, name }, { next = false } = {}) {
  const row = ({ item, quantity }) =>
    `<button type="button" data-ammo="${esc(item.id)}" aria-pressed="${item.id === ammo.chosen}" ${quantity > 0 ? "" : "disabled"}><img src="${esc(item.img)}" alt=""><span>${esc(item.name)}</span><small>${quantity}</small></button>`;
  const html = `<h4>${esc(name)}</h4><div class="list quiver">${ammo.list.map(row).join("")}<button type="button" data-ammo="" aria-pressed="${ammo.none}">${icon("ban")}<span>None: do not count them</span></button></div>`;
  popover(anchor, html, {
    next,
    pick: button => void safely("Ammunition", () => load(activity, button.dataset.ammo))
  });
}
/** Ammunition dropped on a weapon that takes it. False when it is something else. */
export async function loadDropped(entry, data) {
  const own = data?.type === "arc-bar" ? data.key?.split(".")[0] : null,
    fits = entry?.ammo?.list.find(({ item }) => (own ? item.id === own : item.uuid === data?.uuid));
  if (!fits) return false;
  await load(entry.activity, fits.item.id);
  return true;
}
