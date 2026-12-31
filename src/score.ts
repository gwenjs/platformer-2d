import { defineStore, useStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";
import { getCurrentScope, GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import type { IGwenScope } from "@gwenjs/schema";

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

/** For each scene that counts, its first caller and what each thing is worth. */
const counting = /* @__PURE__ */ new WeakMap<
  IGwenScope,
  { caller: IGwenScope; coin: number; stomp: number }
>();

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
  // The scene listens, and not the caller: a caller that is paused, or asleep in a pool, hears
  // nothing, and the other callers would lose the points. A scene that sleeps does not count.
  const caller = getCurrentScope();
  const scene = caller?.meta.type === "scene" ? caller : caller?.owner;
  if (!caller || !scene)
    throw new GwenContextError(GwenContextErrorCodes.OUTSIDE_SCENE_CONTEXT, "useScore");
  const score = useStore(Score);
  const known = counting.get(scene);
  if (known === undefined) {
    const worth = { caller, coin, stomp };
    counting.set(scene, worth);
    scene.hook("platformer:coin", () => void (score.points += worth.coin));
    scene.hook("platformer:stomp", () => void (score.points += worth.stomp));
  } else if (caller !== known.caller && caller.meta.id === known.caller.meta.id) {
    // A hot edit of the first caller: a new scope with the same id.
    Object.assign(known, { caller, coin, stomp });
  }
  return score;
}
