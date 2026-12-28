import { useHook } from "#gwen/core";
import { onEnter } from "#gwen/scene";
import { defineStore, useStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";
import type { EntityId } from "@gwenjs/schema";
import { Left } from "../hot.js";
import { Score } from "../score.js";
import type { World } from "./data.js";

/**
 * The coins that were taken: for each level, their places, `[x, y]`, as the level writes them. A game
 * that is saved then knows them after an update adds coins, or puts them in another order.
 */
type Taken = Record<string, number[][]>;

/**
 * What stays when the hero leaves a level of a world: its points, and the coins it took. It is there
 * until the game stops: `Progress.reset()` is for a new game, and `useSave` can write it.
 */
export const Progress: StoreDefinition<{ points: number; coins: Taken }> =
  /* @__PURE__ */ defineStore("platformer:progress", (): { points: number; coins: Taken } => ({
    points: 0,
    coins: {},
  }));

/** The coins taken when the hero came in, for each scene. A save gives it to the scene it makes. */
const Entered = /* @__PURE__ */ defineStore(
  "platformer:entered",
  (): { level: string; coins: number[][] } => ({ level: "", coins: [] }),
  { scope: "scene" },
);

/** After a save, the level is again as the hero found it: no coin counts twice. Dev only. */
function useSavedProgress(level: string): void {
  const progress = useStore(Progress);
  const entered = useStore(Entered);
  const left = useStore(Left);
  if (left.saved) {
    progress.coins[entered.level] = entered.coins;
    progress.points = left.points;
  } else onEnter((_params, { fresh }) => void (fresh && (left.points = progress.points)));
  entered.level = level;
  entered.coins = [...(progress.coins[level] ?? [])];
}

/** The score of the scene is the one of the game: one number, and `Progress` holds it. */
function useStayingScore(): void {
  const progress = useStore(Progress);
  const score = useStore(Score);
  Object.defineProperty(score, "points", {
    configurable: true,
    enumerable: true,
    get: () => progress.points,
    set(points: number) {
      progress.points = points;
    },
  });
}

/**
 * What the hero did before in this level. Call it before the level. It gives the coins that nobody
 * took yet: `made` gives the coin of each one, in their order.
 */
export function useProgress(
  { keep }: World,
  level: string,
  all: readonly (readonly number[])[],
  made: () => readonly EntityId[],
): readonly (readonly number[])[] {
  useStayingScore();
  if (__GWEN_DEV__) useSavedProgress(level);
  if (keep?.coins === false) return all;
  const progress = useStore(Progress);
  const taken = new Set(progress.coins[level]?.map(String));
  const left = all.filter((at) => !taken.has(String(at)));
  useHook("platformer:coin", (coin) => {
    const at = left[made().indexOf(coin)];
    if (at === undefined) return;
    const known = (progress.coins[level] ??= []);
    // Two coins may have one place, and a game that is loaded may know a coin that is still there.
    if (!known.some((one) => String(one) === String(at))) known.push([...at]);
  });
  return left;
}
