import { usePlayer } from "@gwenjs/input";
import { Climb, Jump, Move } from "./controls.js";
import type { PlatformerIntent } from "./motion.js";

/** Two keys for the same side add up. */
const side = (value: number): number => Math.max(-1, Math.min(1, value));

/**
 * What a player wants, from the actions `Move`, `Jump` and `Climb`: the `intent` of `usePlatformerMovement`.
 * Call it in a `defineActor` factory.
 * @param player - The player, from 0. Default 0.
 */
export function usePlayerIntent(player = 0): () => PlatformerIntent {
  const input = usePlayer(player);
  return () => {
    const jump = input.action(Jump);
    return {
      x: side(input.action(Move).value),
      y: side(input.action(Climb).value),
      jumpPressed: jump.isJustTriggered,
      jumpHeld: jump.isPressed,
    };
  };
}
