/** The red bars between the parts of the deck. Dragging one gives its columns to the part beside it. */
import { ID, setting } from "./shared.mjs";

/** A button and the gap after it. */
export const STEP = 50;
const LEAST = { common: 1, main: 2, items: 1 };

/**
 * How many columns each part has. `wants`: how many the common actions and the items need by themselves.
 * `chosen`: { common, items } as the person left them, null for by itself.
 */
export function share(total, wants, chosen = {}) {
  const most = total - LEAST.main,
    within = (n, high) => Math.max(1, Math.min(Math.round(n), high)),
    // By itself the items never take more than a third.
    common = within(chosen.common ?? wants.common, most - LEAST.items),
    items = within(chosen.items ?? Math.min(wants.items, Math.floor(total / 3)), most - common);
  return { common, main: total - common - items, items };
}
/** What a bar moved by `by` columns to the right leaves. */
export function moved(parts, rod, by) {
  const total = parts.common + parts.main + parts.items,
    next = { common: parts.common, items: parts.items };
  if (rod === "common")
    next.common = Math.max(LEAST.common, Math.min(parts.common + by, total - parts.items - LEAST.main));
  else next.items = Math.max(LEAST.items, Math.min(parts.items - by, total - parts.common - LEAST.main));
  return next;
}

/** How long a bar takes to its place once it is let go: the same in bar.css. */
const SETTLE = 160;
/**
 * `parts()`: the columns now. `live(parts)`: show the parts this wide, also with a piece of a column;
 * null: as saved. While a bar is held it follows the mouse, and only then goes to the nearest column.
 */
export function draggable(root, { parts, live }) {
  // A monster without the common actions has no first bar: where it stood for the others stays as it was.
  const save = chosen =>
    game.settings.set(ID, "split", parts().common ? chosen : { ...chosen, common: setting("split").common ?? null });
  root.addEventListener("pointerdown", event => {
    const rod = event.target.closest(".rod");
    if (!rod || event.button !== 0) return;
    event.preventDefault();
    rod.setPointerCapture(event.pointerId);
    rod.classList.add("held");
    const from = event.clientX,
      before = parts(),
      total = before.common + before.main + before.items,
      whole = ({ common, items }) => ({ common, main: total - common - items, items }),
      // The panel may be shown larger or smaller.
      step = (STEP * rod.getBoundingClientRect().width) / rod.offsetWidth;
    let chosen = null;
    const move = e => {
      if (!chosen && e.clientX === from) return;
      if (!chosen) game.tooltip?.deactivate();
      chosen = moved(before, rod.dataset.rod, (e.clientX - from) / step);
      live(whole(chosen));
    };
    const drop = async () => {
      rod.removeEventListener("pointermove", move);
      rod.classList.remove("held");
      if (!chosen) return;
      const last = { common: Math.round(chosen.common), items: Math.round(chosen.items) };
      root.classList.add("settling");
      live(whole(last));
      try {
        await Promise.all([save(last), new Promise(done => setTimeout(done, SETTLE))]);
      } finally {
        root.classList.remove("settling");
        // Another drag may have begun meanwhile.
        if (!root.querySelector(".rod.held")) live(null);
      }
    };
    rod.addEventListener("pointermove", move);
    rod.addEventListener("lostpointercapture", drop, { once: true });
  });
  root.addEventListener("dblclick", event => {
    if (event.target.closest(".rod")) save({});
  });
  root.addEventListener("keydown", event => {
    const rod = event.target.closest(".rod"),
      by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!rod || !by) return;
    event.preventDefault();
    event.stopPropagation();
    save({ ...setting("split"), ...moved(parts(), rod.dataset.rod, by) });
  });
}
