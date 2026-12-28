/** The words under the creatures. ARC says what happened ("arc-core.word"); here it is drawn. */
import { setting } from "./shared.mjs";

const COLOURS = { good: 0x8fe08a, bad: 0xff8f7d, plain: 0xf4f4f5 };
/** What a word is about (ARC says it) → the setting that shows it. What is not listed always shows. */
const KINDS = {
  attack: "wordAttacks",
  save: "wordSaves",
  check: "wordChecks",
  initiative: "wordInitiative",
  defence: "wordDefence",
  reaction: "wordReactions",
  damage: "wordDamage",
  effect: "wordEffects",
  supply: "wordSupplies",
  move: "wordMoves",
  refusal: "wordRefusals"
};
export const wanted = ({ kind }) => !KINDS[kind] || setting(KINDS[kind]);
/** The line that is written: nothing at all for a plain hit without its die. */
export const lineOf = ({ text, roll }, dice) =>
  [dice && Number.isFinite(roll) ? roll : null, text || null].filter(part => part !== null).join("  ");
const RISE = 150,
  FADE = 500,
  /** Two words of one creature do not come at once. */
  APART = 300;
/** What is on the map now, each with its place and size. */
const live = new Set();
/** When the next word of a token may come. */
const next = new Map();

/**
 * The first place at `box` or farther along that touches no other word. Its neighbours are read too, not only its own.
 * `up`: farther along is higher.
 */
export function laneFor(box, others, up = false) {
  if (up) {
    const flip = b => ({ ...b, y: -b.y - b.h }),
      y = laneFor(flip(box), [...others].map(flip));
    return -y - box.h;
  }
  const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  let { y } = box;
  for (const other of [...others].sort((a, b) => a.y - b.y)) if (touches({ ...box, y }, other)) y = other.y + other.h;
  return y;
}
/** A twenty-sided die, as lines. */
function die(size, color) {
  const g = new PIXI.Graphics(),
    r = size / 2,
    at = (n, far = r) => [r + far * Math.sin((n * Math.PI) / 3), r - far * Math.cos((n * Math.PI) / 3)],
    face = [0, 2, 4].map(n => at(n, r * 0.6));
  for (const [width, tint] of [
    [size * 0.2, 0x000000],
    [size * 0.08, color]
  ]) {
    g.lineStyle({ width, color: tint, join: PIXI.LINE_JOIN.ROUND, cap: PIXI.LINE_CAP.ROUND });
    g.drawPolygon([0, 1, 2, 3, 4, 5].flatMap(n => at(n))).drawPolygon(face.flat());
    for (const [n, corner] of face.entries())
      for (const k of [-1, 0, 1]) g.moveTo(...corner).lineTo(...at((n * 2 + k + 6) % 6));
  }
  return g;
}
/** A few words with a die before them, if something was rolled. */
export function sign(said, { dice = false, color = COLOURS.plain, size = 1 } = {}) {
  const Text = foundry.canvas.containers.PreciseText,
    fontSize = 26 * size,
    label = new Text(said, Text.getTextStyle({ fontSize, fill: color, stroke: 0x000000, strokeThickness: 5 })),
    box = new PIXI.Container();
  if (dice) {
    const icon = die(fontSize, color);
    icon.y = (label.height - fontSize) / 2;
    label.x = fontSize * 1.25;
    box.addChild(icon);
  }
  box.addChild(label);
  box.eventMode = "none";
  return box;
}
const build = ({ good, ...word }) =>
  sign(lineOf(word, setting("wordDice")), {
    dice: setting("wordDice") && Number.isFinite(word.roll),
    color: COLOURS[good === null ? "plain" : good ? "good" : "bad"],
    size: setting("wordSize") / 100
  });
/** Is the page in the background? Nothing is drawn then: words would only pile up, and all come at once later. */
export const asleep = (ticker, now = performance.now()) => now - (ticker?.lastTime ?? now) > 2000;
function draw(word) {
  const object = word.token.object;
  if (!canvas.ready || !object?.visible || asleep(canvas.app.ticker)) return;
  const scale = canvas.dimensions.uiScale ?? 1,
    box = build(word);
  box.scale.set(scale);
  const size = { w: box.width, h: box.height },
    { x } = object.center,
    up = setting("wordWay") === "up",
    away = object.h / 2 + canvas.grid.size * 0.06,
    me = { x: x - size.w / 2, y: object.center.y + (up ? -away - size.h : away), ...size },
    life = setting("wordTime") * 1000,
    way = canvas.grid.size * (up ? -0.3 : 0.3);
  me.y = laneFor(me, live, up);
  live.add(me);
  canvas.interface.addChild(box);
  // All of them move equally fast, so none runs into another.
  const from = performance.now(),
    top = me.y,
    { ticker } = canvas.app;
  const step = () => {
    const age = performance.now() - from;
    if (age >= life || box.destroyed) {
      ticker.remove(step);
      live.delete(me);
      if (!box.destroyed) box.destroy({ children: true });
      return;
    }
    me.y = top + (way * age) / life;
    box.position.set(me.x, me.y);
    box.alpha = Math.min(1, age / RISE, (life - age) / FADE);
  };
  step();
  ticker.add(step);
}
function hear(word) {
  if (!setting("words") || !wanted(word) || !lineOf(word, setting("wordDice"))) return;
  const now = performance.now(),
    at = Math.max(now, next.get(word.token.id) ?? 0);
  next.set(word.token.id, at + APART);
  if (at === now) draw(word);
  else setTimeout(() => draw(word), at - now);
}
export function registerWords() {
  Hooks.on("arc-core.word", hear);
  Hooks.on("canvasTearDown", () => {
    live.clear();
    next.clear();
  });
}
