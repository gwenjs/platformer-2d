import { onDisable, useEntityId } from "#gwen/actor";
import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { useHeroZone } from "./hero-zone.js";
import type { RespawnPointProps } from "./level-data.js";
import { useRespawns } from "./respawn.js";

/**
 * A hero that touches it comes back here: `movement.respawn()` puts its centre at the one of the
 * actor. Call it in the factory of an actor: it makes the collider. It emits
 * `platformer:respawn-point` each time a hero comes in.
 *
 * @example
 * ```ts
 * useRespawnPoint({ w: 40, h: 60 });
 * ```
 */
export function useRespawnPoint({ w, h }: RespawnPointProps): void {
  const id = useEntityId("useRespawnPoint");
  const touched = useHeroZone(id, w, h);
  const physics = usePhysics2D();
  const respawns = useRespawns();
  let before: readonly EntityId[] = [];
  onDisable(() => {
    before = [];
  });
  onUpdate(() => {
    const now = touched();
    const came = now.filter((hero) => !before.includes(hero));
    before = now;
    for (const hero of came) {
      const respawn = respawns.get(hero);
      const place = physics.getPosition(id);
      if (respawn && place) respawn.at = [place.x, place.y];
      emit("platformer:respawn-point", id, hero);
    }
  });
}
