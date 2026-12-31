import { onDisable, useEntityId } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import type { PlatformerMotion } from "./motion.js";
import { DASH } from "./moves.js";
import type { PlatformerMove } from "./moves.js";

/** Settings of {@link useDash}. */
export interface DashSettings {
  /** In world units per second. */
  speed: number;
  /** How long it lasts, in seconds. The hero goes `speed * time` far. */
  time: number;
  /** Time from the start of a dash to the next one, in seconds. */
  cooldown: number;
}

/** Options of {@link useDash}. */
export interface DashOptions extends Partial<DashSettings> {
  /**
   * `true` at the step of the press only. Read once at most for each step: not in a pause, nor when
   * another rule has the step.
   */
  pressed: () => boolean;
  /** The way of the dash, read at its start: under 0 to the left, over 0 to the right. Default, and for 0: `facing`. */
  side?: () => number;
}

/** A time that ends on a step counts, as in the motion. */
const ROUNDING = 1e-6;

/**
 * A fast straight move to the side that the hero faces. In the air, once before the next landing.
 * Call it in a `defineActor` factory.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * const input = usePlayer();
 * useDash(movement, { pressed: () => input.action(Dash).isJustTriggered });
 * ```
 */
export function useDash(
  movement: Pick<PlatformerMotion, "takeOver" | "facing">,
  options: DashOptions,
): PlatformerMove<DashSettings> {
  useEntityId("useDash");
  const { pressed, side: way, speed = 720, time = 0.15, cooldown = 0.4 } = options;
  const settings = { speed, time, cooldown };
  let ready = true;
  /** Time left in this dash, then before the next one. */
  let left = 0;
  let wait = 0;
  let side = 1;
  /** The speed that the last step wrote. */
  let wrote = 0;
  let took = false;
  let active = false;

  movement.takeOver(({ dt, velocity, grounded }) => {
    if (grounded) ready = true;
    // A hit, a spring or a teleport gave another speed: the dash is over.
    if (velocity.x !== wrote || velocity.y !== 0) left = 0;
    if (pressed() && ready && left <= ROUNDING && wait <= ROUNDING) {
      ready = false;
      left = settings.time;
      wait = settings.cooldown;
      side = way?.() || movement.facing;
    }
    if (left <= ROUNDING) return false;
    took = true;
    // The last step can be a part of one: a dash is as long at each frame rate.
    wrote = Math.sign(side) * settings.speed * Math.min(1, left / dt);
    left -= dt;
    velocity.x = wrote;
    velocity.y = 0;
    return true;
  }, DASH);

  onUpdate((dt) => {
    if (dt === 0) return;
    wait -= dt;
    // Another rule had this step: the dash does not start again after it.
    if (!took) left = 0;
    active = took;
    took = false;
  });
  // A hero of a pool. The movement stopped it: that ended the dash.
  onDisable(() => {
    ready = true;
    wait = 0;
    active = false;
  });
  return {
    settings,
    get active() {
      return active;
    },
  };
}
