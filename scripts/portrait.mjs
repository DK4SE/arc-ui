/** A creature as a portrait: used by the party column and the turn order. */
import { ID, setting, esc, icon, percent, gauge } from "./shared.mjs";
import { marksOf } from "./extend.mjs";

/** A moving token as one still picture. Until it is made, a mystery man. */
const stills = new Map(),
  UNKNOWN = "icons/svg/mystery-man.svg";
export function still(src) {
  if (!src || !foundry.helpers?.media?.VideoHelper?.hasVideoExtension(src)) return src;
  if (!stills.has(src)) {
    stills.set(src, UNKNOWN);
    Promise.resolve(game.video?.createThumbnail(src, { width: 200, height: 200 }))
      .then(made => {
        if (!made) return;
        stills.set(src, made);
        Hooks.callAll(`${ID}.refresh`);
      })
      .catch(err => console.warn(`${ID} | ${src}`, err));
  }
  return stills.get(src);
}
/** Its portrait, or the picture of its token. */
export const faceOf = (actor, token = null) =>
  still(
    (setting("faces") === "token" && (token ?? actor?.prototypeToken)?.texture?.src) ||
      actor?.img ||
      token?.texture?.src
  );
const DOWN = ["dead", "unconscious"];
/** What this person may know of a creature's health: "bar", "numbers", "tiers", "state" or "none". */
export function knows(actor, disposition = actor?.prototypeToken?.disposition) {
  if (!actor?.system.attributes?.hp) return "none";
  const friend = disposition === CONST.TOKEN_DISPOSITIONS.FRIENDLY;
  return actor.isOwner || actor.hasPlayerOwner || friend ? "bar" : setting("enemyHealth");
}
/** What Arcane Ward still takes, once it is there: null without one. */
export function wardOf(actor) {
  const ward = [...(actor?.items ?? [])].find(i => i.system.identifier === "arcane-ward"),
    { value, max } = ward?.system.uses ?? {};
  return Number(max) > 0 ? (value ?? 0) : null;
}
/** One word for how it stands. "tiers" tells more of them than "state". */
const stands = (value, max, down, how) =>
  down
    ? "Down"
    : how === "tiers" && value <= max / 4
      ? "Critical"
      : value <= max / 2
        ? "Bloodied"
        : how !== "tiers"
          ? ""
          : value < max
            ? "Hurt"
            : "Unhurt";
export function health(actor, how) {
  const { hp = {} } = actor?.system.attributes ?? {},
    max = hp.effectiveMax ?? hp.max ?? 0,
    value = hp.value ?? 0;
  if (how === "none") return { classes: "", bar: "", text: "", count: "" };
  const down = value <= 0 || DOWN.some(s => actor.statuses?.has(s)),
    bloodied = !down && value <= max / 2;
  const state = stands(value, max, down, how),
    drawn = how === "bar" || how === "numbers",
    numbers = drawn && (how === "numbers" || actor.isOwner || actor.hasPlayerOwner),
    ward = numbers && wardOf(actor);
  return {
    classes: `${down ? "down" : ""} ${bloodied ? "bloodied" : ""} ${state === "Critical" ? "critical" : ""}`,
    bar: drawn
      ? `<span class="life">${gauge(value, max)}${hp.temp && numbers ? `<span class="temp" style="--at:${percent(hp.temp, max) / 100}"></span>` : ""}</span>`
      : "",
    /** Short, to write on the portrait. */
    count: numbers ? `${value}/${max}` : "",
    text: numbers
      ? `${value}/${max}${hp.temp ? ` +${hp.temp}` : ""} Hit Points${ward ? `, Arcane Ward ${ward}` : ""}`
      : state
  };
}
/** Up to `max` small icons of what is on it. */
export const marks = (actor, max = 4) =>
  [...(actor ? marksOf(actor) : []), ...[...(actor?.temporaryEffects ?? [])].map(e => ({ img: e.img, label: e.name }))]
    .slice(0, max)
    .map(e => `<img src="${esc(e.img)}" alt="${esc(e.label)}">`)
    .join("");
export const targeted = token => !!token?.object?.isTargeted;
export const cross = `<span class="cross">${icon("crosshairs")}</span>`;

const WAYS = ["walk", "fly", "swim", "climb", "burrow"];
/** What the party knows of each other. */
export function facts(actor) {
  const { attributes = {}, skills = {} } = actor.system,
    { movement = {}, ac } = attributes,
    speeds = movement.speeds ?? movement,
    held = [...(actor.concentration?.effects ?? [])],
    spell = [...(actor.concentration?.items ?? [])][0]?.name ?? held[0]?.name;
  return {
    ac: ac?.value ?? null,
    passive: skills.prc?.passive ?? null,
    speed: WAYS.filter(way => Number(speeds[way]) > 0)
      .map(way => `${way === "walk" ? "" : `${way} `}${speeds[way]}`)
      .join(", "),
    units: movement.units ?? "ft",
    holds: held.length ? (spell ?? "a spell") : "",
    has: [...(actor.temporaryEffects ?? [])].filter(e => !held.some(h => h.id === e.id)).map(e => e.name)
  };
}
/** The tooltip of a portrait: lines of HTML, already safe. */
export function about(actor, { name = actor.name, text = "", away = false } = {}) {
  const { ac, passive, speed, units, holds, has } = facts(actor),
    line = [ac && `AC ${ac}`, passive && `Passive Perception ${passive}`, speed && `Speed ${speed} ${units}`].filter(
      Boolean
    );
  return [
    `<b>${esc(name)}</b>`,
    text && `<span>${esc(text)}</span>`,
    line.length && `<span>${esc(line.join(" · "))}</span>`,
    holds && `<span>Concentrating on ${esc(holds)}</span>`,
    has.length && `<span>${esc(has.join(", "))}</span>`,
    away && "<small>Not on this scene</small>"
  ]
    .filter(Boolean)
    .join("");
}
