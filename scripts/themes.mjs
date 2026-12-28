/** Black or white: five colours, and how solid the panels are. What means something keeps its own colour. */
import { setting } from "./shared.mjs";

const COLOURS = ["bg", "border", "accent", "text", "hp"];
export const THEMES = {
  black: {
    name: "Black",
    bg: "#0d0a0c",
    border: "#6e5a3a",
    accent: "#e0b95e",
    text: "#efe4cf",
    hp: "#a3262a",
    solid: 94,
    // What is laid behind the buttons
    shade: "#000000"
  },
  white: {
    name: "White",
    bg: "#f6f0e3",
    border: "#90826f",
    accent: "#a3125f",
    text: "#1d181b",
    hp: "#c2474a",
    solid: 97,
    shade: "#f6f0e3"
  }
};
/** ARC keeps its colours in three properties. */
const CORE = {
  "--arc-panel": t => `color-mix(in srgb, ${t.bg} ${t.solid}%, transparent)`,
  "--arc-ink": t => t.text,
  "--arc-gold": t => t.accent
};
export function applyTheme() {
  const { style } = document.documentElement,
    // A theme of an earlier version is no more.
    theme = THEMES[setting("theme")] ?? THEMES.black;
  for (const key of COLOURS) style.setProperty(`--sb-${key}`, theme[key]);
  style.setProperty("--sb-shade", theme.shade);
  style.setProperty("--sb-solid", `${theme.solid}%`);
  for (const [name, of] of Object.entries(CORE)) style.setProperty(name, of(theme));
}
