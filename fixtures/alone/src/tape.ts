import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** From this step on: the direction, and the jump held or not. */
type Row = readonly [step: number, x: number, jump: boolean];

/** Plays a hero with no player: a demo, a replay or a test. An AI has the same shape. */
export function useTape(rows: readonly Row[]): () => PlatformerIntent {
  let step = 0;
  let held = false;
  return () => {
    const [, x, jumpHeld] = rows.findLast(([from]) => from <= step) ?? [0, 0, false];
    step += 1;
    const jumpPressed = jumpHeld && !held;
    held = jumpHeld;
    return { x, jumpPressed, jumpHeld };
  };
}
