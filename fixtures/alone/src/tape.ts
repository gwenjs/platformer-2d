import { onUpdate } from "@gwenjs/core/system";
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** From this step on: the direction, and the jump held or not. */
type Row = readonly [step: number, x: number, jump: boolean];

/**
 * Plays a hero with no player: a demo, a replay or a test. An AI has the same shape. Call it in
 * the factory of the hero, before the movement.
 */
export function useTape(rows: readonly Row[]): () => PlatformerIntent {
  let step = -1;
  let held = false;
  // The kit reads its intent in a pause too: the tape waits there.
  onUpdate((dt) => {
    if (dt > 0) step += 1;
  });
  return () => {
    const [, x, jumpHeld] = rows.findLast(([from]) => from <= step) ?? [0, 0, false];
    const jumpPressed = jumpHeld && !held;
    held = jumpHeld;
    return { x, jumpPressed, jumpHeld };
  };
}
