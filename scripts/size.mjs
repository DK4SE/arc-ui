/** How large a panel is. */
import { setting } from "./shared.mjs";

/** The size that was asked for, or what still fits: half of it at the least. */
export const fitting = (wanted, width, room) => (width > room ? Math.max(wanted / 2, (wanted * room) / width) : wanted);
/** Sets the size of a panel, smaller when the window is too narrow for it. */
export function fit(panel, wanted) {
  panel.style.zoom = wanted;
  const { width } = panel.getBoundingClientRect();
  panel.style.zoom = fitting(wanted, width, window.innerWidth - 16);
}
/** Made for a window of 1920 by 1080. In another one the panels follow its tighter side. */
export const forWindow = (width, height) => Math.max(0.6, Math.min(2, width / 1920, height / 1080));
/** The size a person chose for a panel, for this window when they asked for that. */
export const sized = key =>
  (setting(key) / 100) * (setting("autoSize") ? forWindow(window.innerWidth, window.innerHeight) : 1);

/** How far something at the bottom of the window has to go up so that the bar does not cover it. */
export const lift = (box, bar, height) =>
  bar && box.width && box.left < bar.right && box.right > bar.left ? Math.max(0, Math.round(height - bar.top + 8)) : 0;
/** In a narrow window the bar lies over Foundry's chat box and its list of players: they go above it. */
export function makeRoom() {
  const bar = document.querySelector("#arc-bar:not([hidden]) .body")?.getBoundingClientRect();
  for (const id of ["chat-notifications", "players"]) {
    const box = document.getElementById(id);
    if (!box) continue;
    // The names of the players are wider than the list that holds them.
    const { left, width } = box.getBoundingClientRect(),
      right = left + (width && Math.max(width, box.scrollWidth));
    box.style.setProperty("--arc-lift", `${lift({ left, right, width }, bar, window.innerHeight)}px`);
  }
}
