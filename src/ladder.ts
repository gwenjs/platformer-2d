import type { PlatformerMotion } from "./motion.js";
import type { PlatformerMove } from "./moves.js";

/** Settings of {@link useLadder}. */
export interface LadderSettings {
  /** Speed of the climb, and to the side on the ladder. In world units per second. */
  speed: number;
}

/**
 * A hero that climbs, with the `y` of its intent. A ladder is a collider of `Groups.ladder`: the
 * hero is on it when its centre is. Call it after `usePlatformerMovement`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useLadder(movement, { speed: 90 });
 * ```
 */
export function useLadder(
  _movement: Pick<PlatformerMotion, "takeOver" | "airJump" | "launch">,
  options: Partial<LadderSettings> = {},
): PlatformerMove<LadderSettings> {
  const { speed = 120 } = options;
  return { settings: { speed }, active: false };
}
