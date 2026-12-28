import { defineStore, useStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";
import { getCurrentScope } from "@gwenjs/kit";

/** Options of {@link useScore}: what each thing is worth. */
export interface ScoreOptions {
  /** Points for a coin. Default 1. */
  coin?: number;
  /** Points for an enemy that the hero lands on. Default 0. */
  stomp?: number;
}

/** The points of the scene. `useStore(Score)` reads them anywhere in it. */
export const Score: StoreDefinition<{ points: number }> = /* @__PURE__ */ defineStore(
  "platformer:score",
  () => ({ points: 0 }),
  { scope: "scene" },
);

/** The scenes that count. */
const counting = /* @__PURE__ */ new WeakSet<object>();

/**
 * Counts the points of the scene, from `platformer:coin` and `platformer:stomp`. It needs no physics:
 * the events of your own coins count too. Call it in a scene, or in an actor or a system of it.
 *
 * @example
 * ```ts
 * const score = useScore({ coin: 10, stomp: 100 });
 * onUpdate(() => show(score.points));
 * ```
 */
export function useScore(options: ScoreOptions = {}): { points: number } {
  const { coin = 1, stomp = 0 } = options;
  const score = useStore(Score);
  // The scene listens, and not the caller: a caller that is paused, or asleep in a pool, hears
  // nothing, and the other callers would lose the points. A scene that sleeps does not count.
  const scope = getCurrentScope();
  const scene = scope?.meta.type === "scene" ? scope : scope?.owner;
  if (scene && !counting.has(scene)) {
    counting.add(scene);
    scene.hook("platformer:coin", () => void (score.points += coin));
    scene.hook("platformer:stomp", () => void (score.points += stomp));
  }
  return score;
}
