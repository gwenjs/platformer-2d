import { onCleanup, useHook } from "#gwen/core";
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

/** Who counts for each score: the first one does, and the next one when it ends. */
const counters = /* @__PURE__ */ new WeakMap<object, object[]>();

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
  const line = counters.get(score) ?? [];
  counters.set(score, line);
  const me = {};
  line.push(me);
  onCleanup(() => void line.splice(line.indexOf(me), 1));
  const add = (points: number): void => {
    if (line[0] === me) score.points += points;
  };
  useHook("platformer:coin", () => add(coin));
  useHook("platformer:stomp", () => add(stomp));
  return score;
}
