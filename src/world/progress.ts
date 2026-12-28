import { defineStore } from "#gwen/store";
import type { StoreDefinition } from "#gwen/store";
import type { EntityId } from "@gwenjs/schema";
import type { World } from "./data.js";

/** The coins that were taken: for each level, their turn in its list. From 0. */
type Taken = Record<string, number[]>;

/**
 * What stays when the hero leaves a level of a world: its points, and the coins it took. It is there
 * until the game stops: `Progress.reset()` is for a new game, and `useSave` can write it.
 */
export const Progress: StoreDefinition<{ points: number; coins: Taken }> =
  /* @__PURE__ */ defineStore("platformer:progress", (): { points: number; coins: Taken } => ({
    points: 0,
    coins: {},
  }));

/** Nothing stays yet. */
export function useProgress<Coin>(
  _world: World,
  _level: string,
  all: readonly Coin[],
  _made: () => readonly EntityId[],
): readonly Coin[] {
  return all;
}
