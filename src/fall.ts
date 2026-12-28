import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "./level-data.js";
import { useRespawns } from "./respawn.js";

/**
 * Stops the fall of a hero that left its level: `margin` world units under it, the hero goes back to
 * its last respawn point, or to its start. It emits `platformer:fall`, then `platformer:respawn`.
 * Call it in the scene of the level.
 *
 * @example
 * ```ts
 * useFallLimit(usePlatformerLevel(cave, { hero: Hero, block: Block }));
 * ```
 */
export function useFallLimit(level: Pick<PlacedLevel, "hero" | "bounds">, margin = 200): void {
  const physics = usePhysics2D();
  const respawns = useRespawns();
  const { hero, bounds } = level;
  const limit = bounds.y + bounds.height + margin;
  let under = false;
  onUpdate(() => {
    const id = hero.entityId;
    const was = under;
    // The game may have removed the hero.
    under = physics.hasBody(id) && (physics.getPosition(id)?.y ?? limit) > limit;
    // Once for each fall: a hero that the kit does not move may stay there.
    if (!under || was) return;
    emit("platformer:fall", id);
    respawns.get(id)?.go();
  });
}
