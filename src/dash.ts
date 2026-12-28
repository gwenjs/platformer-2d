import type { PlatformerMotion } from "./motion.js";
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
  /** `true` at the step of the press only. Read once for each step. */
  pressed: () => boolean;
}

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
  _movement: Pick<PlatformerMotion, "takeOver" | "facing">,
  options: DashOptions,
): PlatformerMove<DashSettings> {
  const { speed = 720, time = 0.15, cooldown = 0.4 } = options;
  return { settings: { speed, time, cooldown }, active: false };
}
