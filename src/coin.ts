import { onDisable, useEntityId, useSelf } from "#gwen/actor";
import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import type { EntityId } from "@gwenjs/schema";
import { useHeroZone } from "./hero-zone.js";

/** Options of {@link useCoin}. */
export interface CoinOptions {
  /** The size of the zone where a hero takes it, in world units. The actor is its centre. */
  w: number;
  h: number;
  /**
   * What the coin does when a hero takes it. Default: it ends, or goes back to its pool. Called once
   * in a life.
   */
  onTake?: (hero: EntityId) => void;
}

/**
 * A thing that a hero takes by touching it: a coin, a key, a heart. A hero is any actor with a
 * collider in `Groups.hero`. Call it in the factory of an actor: it makes the collider. It emits
 * `platformer:coin`.
 *
 * @example
 * ```ts
 * useCoin({ w: 30, h: 30 });
 * ```
 */
export function useCoin(options: CoinOptions): void {
  const id = useEntityId("useCoin");
  const { w, h, onTake } = options;
  const answer = onTake ?? useSelf().release;
  const touched = useHeroZone(id, w, h);
  let taken = false;
  onDisable(() => {
    taken = false;
  });
  onUpdate(() => {
    const [hero] = taken ? [] : touched();
    if (hero === undefined) return;
    taken = true;
    emit("platformer:coin", id, hero);
    answer(hero);
  });
}
