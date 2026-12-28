import { onDisable, useSelf } from "#gwen/actor";
import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { useBoxCollider, usePhysics2D } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups } from "./groups.js";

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
  const { w, h, onTake } = options;
  const self = useSelf();
  const answer = onTake ?? self.release;
  const physics = usePhysics2D();
  const zone = useBoxCollider({ w, h, sensor: true, group: Groups.pickup });
  const place = { x: 0, y: 0, rotation: 0 };
  let taken = false;
  onDisable(() => {
    taken = false;
  });
  const inside = (group: typeof Groups.hero): EntityId[] =>
    physics.queryRect(place.x, place.y, w / 2, h / 2, { groups: group });
  onUpdate(() => {
    if (taken || zone.touching === 0) return;
    physics.getPosition(self.id, place);
    // A collider with no group touches every group, and a query of any group sees it: such a crate
    // is in the two lists. A hero is in the first one only.
    const props = inside(Groups.prop);
    const hero = inside(Groups.hero).find((id) => !props.includes(id));
    if (hero === undefined) return;
    taken = true;
    emit("platformer:coin", self.id, hero);
    answer(hero);
  });
}
