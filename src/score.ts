import { onCleanup, useEngine } from "#gwen/core";
import { defineStore, useStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";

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

/** One counter for each score, whatever the number of callers. */
const counters = /* @__PURE__ */ new WeakMap<object, { callers: number; stop: () => void }>();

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
  let counter = counters.get(score);
  if (counter === undefined) {
    // On the engine and not `useHook`: that one is silent while its caller sleeps in a pool or is
    // paused, and the other callers would lose the points.
    const { hooks } = useEngine();
    const stops = [
      hooks.hook("platformer:coin", () => void (score.points += coin)),
      hooks.hook("platformer:stomp", () => void (score.points += stomp)),
    ];
    counter = { callers: 0, stop: () => stops.forEach((stop) => stop()) };
    counters.set(score, counter);
  }
  const mine = counter;
  mine.callers += 1;
  onCleanup(() => {
    mine.callers -= 1;
    if (mine.callers > 0) return;
    mine.stop();
    counters.delete(score);
  });
  return score;
}
