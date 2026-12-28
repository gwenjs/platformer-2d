import { usePlayer } from "@gwenjs/input";
import { Jump, Move } from "./controls.js";
import type { PlatformerIntent } from "./motion.js";

/**
 * What a player wants, from the actions `Move` and `Jump`: the `intent` of `usePlatformerMovement`.
 * Call it in a `defineActor` factory.
 * @param player - The player, from 0. Default 0.
 */
export function usePlayerIntent(player = 0): () => PlatformerIntent {
  const input = usePlayer(player);
  return () => {
    const jump = input.action(Jump);
    return {
      // Two keys for the same side add up.
      x: Math.max(-1, Math.min(1, input.action(Move).value)),
      jumpPressed: jump.isJustTriggered,
      jumpHeld: jump.isPressed,
    };
  };
}
