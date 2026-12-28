import { useSelf } from "#gwen/actor";
import { useBoxCollider, usePhysics2D } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups } from "./groups.js";

/** Makes a zone around the actor. The call it gives says which hero is in the zone now. */
export function useHeroZone(w: number, h: number): () => EntityId | undefined {
  const self = useSelf();
  const physics = usePhysics2D();
  const zone = useBoxCollider({ w, h, sensor: true, group: Groups.pickup });
  const place = { x: 0, y: 0, rotation: 0 };
  const inside = (group: typeof Groups.hero): EntityId[] =>
    physics.queryRect(place.x, place.y, w / 2, h / 2, { groups: group });
  return () => {
    if (zone.touching === 0) return undefined;
    physics.getPosition(self.id, place);
    // A query of any group sees a collider with no group: such a crate is in the list of each one.
    const lists = Object.values(Groups).map(inside);
    return inside(Groups.hero).find((id) => !lists.every((list) => list.includes(id)));
  };
}
