import { onDisable, useEntityId } from "#gwen/actor";
import type { PlatformerMotion } from "./motion.js";
import { DOUBLE_JUMP } from "./moves.js";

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
  movement: Pick<PlatformerMotion, "airJump" | "onLand">,
  options: Partial<DoubleJumpSettings> = {},
): { readonly settings: DoubleJumpSettings } {
  useEntityId("useDoubleJump");
  const { extra = 1 } = options;
  const settings = { extra };
  let used = 0;
  const giveBack = (): void => {
    used = 0;
  };
  movement.onLand(giveBack);
  // A hero of a pool that comes back in the air.
  onDisable(giveBack);
  movement.airJump(() => used < settings.extra && (used += 1) > 0, DOUBLE_JUMP);
  return { settings };
}
