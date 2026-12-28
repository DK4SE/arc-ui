/**
 * Tokens that set off and arrive gently. Foundry walks a way piece by piece, each at one speed; here all the pieces
 * share one course: faster over the first half square, and slower over the last.
 */
import { ID, setting } from "./shared.mjs";

/** How long it takes to come this far, when a square takes 1 at full speed. `ramp`: over which it gains it. */
export function timeAt(at, whole, ramp) {
  const r = Math.min(ramp, whole / 2),
    to = d => (d < r ? 2 * Math.sqrt(r * d) : r + d);
  return at <= whole / 2 ? to(at) : 2 * to(whole / 2) - to(whole - at);
}
/** The other way round: how far it is by then. */
export function placeAt(time, whole, ramp) {
  const r = Math.min(ramp, whole / 2),
    of = t => (t < 2 * r ? (t * t) / (4 * r) : t - r),
    end = timeAt(whole, whole, ramp);
  return time <= end / 2 ? of(time) : whole - of(end - time);
}
/** One piece of the way, from `from` to `to`: how much longer it takes, and its curve. */
export function pieceOf(from, to, whole, ramp) {
  const begins = timeAt(from, whole, ramp),
    takes = timeAt(to, whole, ramp) - begins,
    long = to - from;
  return {
    stretch: takes / long,
    easing: t => Math.max(0, Math.min(1, (placeAt(begins + t * takes, whole, ramp) - from) / long))
  };
}

const RAMP = 0.6,
  courses = new WeakMap();
const far = (a, b) => Math.hypot((b.x ?? a.x) - a.x, (b.y ?? a.y) - a.y);
/** The whole way of the movement a token is making, and where the next piece of it begins. */
function courseOf(token) {
  const { origin, passed } = token.document.movement ?? {},
    known = courses.get(token);
  if (!origin || !passed?.waypoints?.length) return null;
  // A way that goes on after a stop has a new list of its own.
  if (known?.steps === passed.waypoints) return known;
  let whole = 0,
    last = origin;
  for (const point of passed.waypoints) {
    whole += far(last, point);
    last = { x: point.x ?? last.x, y: point.y ?? last.y };
  }
  const course = {
    steps: passed.waypoints,
    whole,
    at: 0,
    last: { x: origin.x, y: origin.y, elevation: origin.elevation ?? 0 }
  };
  courses.set(token, course);
  return course;
}
function gently(token, to, options) {
  if (!setting("smooth") || !options.chain || options.name !== token.movementAnimationName) return options;
  if (!("x" in to || "y" in to) || options.duration !== undefined || options.easing) return options;
  if (CONFIG.Token.movement.actions[options.action]?.teleport) return options;
  const course = courseOf(token),
    long = course && far(course.last, to);
  if (!long || !course.whole) return options;
  const from = course.at,
    end = Math.min(course.whole, from + long),
    start = { ...token._getAnimationData(), ...course.last };
  course.at = end;
  for (const key of Object.keys(course.last)) course.last[key] = to[key] ?? course.last[key];
  if (!(end > from)) return options;
  const { stretch, easing } = pieceOf(from, end, course.whole, RAMP * canvas.grid.size),
    defaults = CONFIG.Token.movement.actions[options.action]?.getAnimationOptions?.(token.document) ?? {},
    duration = defaults.duration ?? token._getAnimationDuration(start, to, { ...defaults, ...options });
  return Number.isFinite(duration) && duration > 0 ? { ...options, duration: duration * stretch, easing } : options;
}
/** Before the first scene is drawn. Nothing is written: each screen moves its own tokens. */
export function registerMotion() {
  const Base = CONFIG.Token?.objectClass;
  if (!Base) return;
  CONFIG.Token.objectClass = class extends Base {
    animate(to, options = {}) {
      try {
        options = gently(this, to, options);
      } catch (err) {
        // Then it walks as always.
        console.warn(`${ID} | movement`, err);
      }
      return super.animate(to, options);
    }
  };
}
