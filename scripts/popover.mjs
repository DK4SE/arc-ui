/** One small panel over the interface at a time: spell levels, dice, conditions, hit points. */
let box = null,
  opener = null,
  spot = null;

export function closePopover() {
  box?.remove();
  box = null;
  opener = null;
}
/**
 * @param {Element} anchor   what it opens beside; the same one again closes it
 * @param {string} html
 * @param {object} [options]
 * @param {Function} [options.pick]  gets the button that was pressed and the event. Returns true to stay open
 * @param {boolean} [options.next]  the next step of the one that is open: takes its place
 */
export function popover(anchor, html, { pick, kind = "", next = false } = {}) {
  const name = anchor.dataset.pop ?? null,
    again = !next && box && name && opener === name;
  closePopover();
  if (again) return null;
  opener = name;
  box = Object.assign(document.createElement("div"), {
    id: "arc-pop",
    className: `arc-ui ${kind}`,
    innerHTML: html
  });
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", anchor.getAttribute("aria-label") ?? "Options");
  document.body.append(box);
  // The bar may have been drawn again since.
  if (anchor.isConnected) spot = anchor.getBoundingClientRect();
  const at = spot ?? anchor.getBoundingClientRect(),
    me = box.getBoundingClientRect(),
    up = at.top - me.height - 8;
  box.style.left = `${Math.max(8, Math.min(at.left + at.width / 2 - me.width / 2, window.innerWidth - me.width - 8))}px`;
  box.style.top = `${up >= 8 ? up : Math.min(at.bottom + 8, Math.max(8, window.innerHeight - me.height - 8))}px`;
  box.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (button && pick && !(await pick(button, event))) closePopover();
  });
  for (const n of ["pointerdown", "wheel"]) box.addEventListener(n, e => e.stopPropagation(), { passive: true });
  box.addEventListener("contextmenu", e => e.preventDefault());
  box.querySelector("input")?.focus();
  return box;
}
export function watchPopover() {
  // The button that opened it decides for itself.
  document.addEventListener(
    "pointerdown",
    e => {
      if (box && !box.contains(e.target) && !(opener && e.target.closest?.("[data-pop]")?.dataset.pop === opener))
        closePopover();
    },
    true
  );
  document.addEventListener(
    "keydown",
    e => {
      if (!box || e.key !== "Escape") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      closePopover();
    },
    true
  );
}
