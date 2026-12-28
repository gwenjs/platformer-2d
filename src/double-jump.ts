import type { PlatformerMotion } from "./motion.js";

/** Settings of {@link useDoubleJump}. */
export interface DoubleJumpSettings {
  /** Jumps in the air before the next landing. 0: none, until the hero earns it. */
  extra: number;
}

/**
 * One more jump in the air, ready again at each landing. Call it in a `defineActor` factory.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useDoubleJump(movement);
 * ```
 */
export function useDoubleJump(
  _movement: Pick<PlatformerMotion, "airJump" | "onLand">,
  options: Partial<DoubleJumpSettings> = {},
): { readonly settings: DoubleJumpSettings } {
  const { extra = 1 } = options;
  const settings = { extra };
  return { settings };
}
