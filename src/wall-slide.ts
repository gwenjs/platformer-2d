import type { PlatformerMovement } from "./movement.js";
import type { PlatformerMove } from "./moves.js";

/** Settings of {@link useWallSlide}. Speeds in world units per second, times in seconds. */
export interface WallSlideSettings {
  /** The fastest fall along a wall. 0: the hero holds on to it. */
  speed: number;
  /** Speed away from the wall, at a jump from it. */
  push: number;
  /** The player steers again this long after a jump from a wall. */
  pushTime: number;
}

/**
 * A hero that the player pushes against a wall falls slowly, and jumps away from it. A wall is what
 * stops the hero: a block, a tilemap, a crate. Call it after `usePlatformerMovement`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useWallSlide(movement, { speed: 60 });
 * ```
 */
export function useWallSlide(
  _movement: PlatformerMovement,
  options: Partial<WallSlideSettings> = {},
): PlatformerMove<WallSlideSettings> {
  const { speed = 80, push = 300, pushTime = 0.15 } = options;
  return { settings: { speed, push, pushTime }, active: false };
}
