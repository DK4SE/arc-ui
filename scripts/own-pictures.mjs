/** Pictures and cursors of one's own, in place of the drawn ones. The GM can decide them for the whole table. */
import { setting, esc } from "./shared.mjs";

/** kind: [name, what the system shows without a picture, where it points] */
export const CURSORS = {
  default: ["Arrow", "default", [3, 2]],
  pointer: ["Hand", "pointer", [11, 3]],
  grab: ["Open hand", "grab", [16, 16]],
  move: ["Walk", "pointer", [3, 2]],
  melee: ["Melee attack", "crosshair", [3, 3]],
  shoot: ["Ranged attack", "crosshair", [16, 16]],
  spell: ["Spell", "crosshair", [8, 8]],
  aim: ["Choose a target", "crosshair", [16, 16]],
  far: ["Out of range", "not-allowed", [16, 16]],
  no: ["Not possible", "not-allowed", [16, 16]]
};
const EVERYWHERE = ["default", "pointer", "grab"];
/** Only a picture from Foundry's own folders, or null. It is written into a style. */
export function clean(path) {
  const text = String(path ?? "").trim();
  return /^(?!\/|.*\.\.)[^"'()\\<>:;{}\n\r]{1,250}\.(?:svg|png|webp|jpe?g|gif|avif)$/i.test(text) ? text : null;
}
export const packNow = () => setting("pack") ?? {};
export const pictureOf = deed => clean(packNow().deeds?.[deed]);
export function cursorOf(kind) {
  const { image, x, y } = packNow().cursors?.[kind] ?? {},
    [, , [left, top]] = CURSORS[kind],
    spot = (n, usual) => (Number.isFinite(n) && n >= 0 && n < 128 ? Math.round(n) : usual);
  return { image: clean(image), x: spot(x, left), y: spot(y, top) };
}
/** The same pack with one thing changed. An empty picture takes it out. */
export function changed(pack, group, id, value) {
  const { [id]: was, ...rest } = pack?.[group] ?? {},
    next = group === "deeds" ? clean(value) : { ...was, ...value },
    empty = group === "deeds" ? !next : !clean(next.image);
  return { deeds: {}, cursors: {}, ...pack, [group]: empty ? rest : { ...rest, [id]: next } };
}
/** Later in the page than the drawn ones, so that these win. */
export function applyCursors() {
  const route = path => foundry.utils.getRoute?.(encodeURI(path)) ?? `/${encodeURI(path)}`;
  const rules = Object.entries(CURSORS)
    .map(([kind, [, usual]]) => {
      const { image, x, y } = cursorOf(kind);
      if (!image) return "";
      const value = `url("${route(image)}") ${x} ${y}, ${usual}`;
      return EVERYWHERE.includes(kind)
        ? `body.arc-cursors{--cursor-${kind}:${value};--cursor-${kind}-down:${value}}`
        : `body.arc-cursors[data-arc-cursor="${kind}"] #board{cursor:${value} !important}`;
    })
    .join("\n");
  let sheet = document.getElementById("arc-cursor-pack");
  if (!sheet && !rules) return;
  if (!sheet) document.head.append((sheet = Object.assign(document.createElement("style"), { id: "arc-cursor-pack" })));
  if (sheet.textContent !== rules) sheet.textContent = rules;
}

/* Its page in the settings */

const browses = () => game.user.can?.("FILES_BROWSE") ?? game.user.isGM;
/** The drawn cursors live in the style. Here one is read from it, so that the page shows what is on the screen. */
function drawnCursor(kind) {
  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = everyRule(sheet.cssRules);
    } catch {
      // A style from another address keeps its rules to itself.
      continue;
    }
    for (const { selectorText = "", style } of rules) {
      const text = EVERYWHERE.includes(kind)
        ? selectorText === "body.arc-cursors" && style.getPropertyValue(`--cursor-${kind}`)
        : selectorText.includes(`[data-arc-cursor="${kind}"]`) &&
          selectorText.includes(".arc-cursors") &&
          style.getPropertyValue("cursor");
      const found = imageOf(text);
      if (found) return found;
    }
  }
  return null;
}
/** Those of layers and of imported styles too: Foundry puts the style of a module in a layer. */
function* everyRule(rules) {
  for (const rule of rules ?? []) {
    if (rule.selectorText) yield rule;
    const inside = rule.cssRules ?? rule.styleSheet?.cssRules;
    if (inside) yield* everyRule(inside);
  }
}
/** The picture in `url("…") 3 2, pointer`, or null. */
export const imageOf = text => /url\("((?:[^"\\]|\\.)+)"\)/.exec(text || "")?.[1].replace(/\\(.)/g, "$1") ?? null;
/** What is there without a picture of one's own: the drawn icon, the painted one, or the drawn cursor. */
const asItCame = (group, id, deed) => {
  if (group === "cursors") {
    const image = drawnCursor(id);
    return image ? `<img src="${esc(image)}" alt="">` : "";
  }
  return setting("icons") === "painted"
    ? `<img src="icons/${deed.art}.webp" alt="">`
    : `<i class="fa-solid fa-${deed.icon}" inert></i>`;
};
export function page({ deeds, off, lock }) {
  const shut = off ? "disabled" : "";
  const row = (group, id, name, path, more = "") =>
    `<div class="own-picture ${path ? "own" : ""}"><span>${path ? `<img src="${esc(path)}" alt="">` : asItCame(group, id, deeds[id])}</span><b>${esc(name)}</b>
      <input type="text" data-pack="${group}.${id}" value="${esc(path ?? "")}" placeholder="As it came" aria-label="Picture for ${esc(name)}" ${shut}>${more}
      ${browses() ? `<button type="button" data-browse="${group}.${id}" aria-label="Choose a file for ${esc(name)}" ${shut}><i class="fa-solid fa-folder-open" inert></i></button>` : ""}</div>`;
  const actions = Object.entries(deeds).map(([id, { label }]) => row("deeds", id, label, pictureOf(id))),
    cursors = Object.entries(CURSORS).map(([id, [name]]) => {
      const { image, x, y } = cursorOf(id),
        spot = (axis, n) =>
          `<input type="number" min="0" max="127" data-spot="${id}.${axis}" value="${n}" aria-label="${esc(name)}: where it points, ${axis}" ${image && !off ? "" : "disabled"}>`;
      return row("cursors", id, name, image, spot("x", x) + spot("y", y));
    });
  return `<p class="hint">A picture from Foundry's folders for each action and each cursor. Empty: as it came. ${lock}</p>
    <div class="arc-group"><h3>Common actions</h3>${actions.join("")}</div>
    <div class="arc-group"><h3>Cursors</h3><p class="hint">32 × 32 pixels are best, 128 × 128 at the most. The two numbers: the pixel that points.</p>${cursors.join("")}</div>`;
}
/** Foundry's window for files. */
export const browse = (current, picked) =>
  new foundry.applications.apps.FilePicker.implementation({
    type: "image",
    current: current ?? "",
    callback: picked
  }).render(true);
