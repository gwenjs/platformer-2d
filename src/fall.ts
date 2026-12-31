import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import { usePhysics2D } from "@gwenjs/physics2d";
import { useFallChecks } from "./level-checks.js";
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
export function useFallLimit(level: Pick<PlacedLevel, "hero" | "bounds">, margin?: number): void {
  try {
    useFall(level, margin);
  } catch (cause) {
    if (!(cause instanceof GwenContextError)) throw cause;
    const { OUTSIDE_SCENE_CONTEXT } = GwenContextErrorCodes;
    throw new GwenContextError(OUTSIDE_SCENE_CONTEXT, "useFallLimit", { cause });
  }
}

/** The same, for a level that the hero may be leaving: it does not fall out of it then. */
export function useFall(
  level: Pick<PlacedLevel, "hero" | "bounds">,
  margin = 200,
  leaves: () => boolean = () => false,
): void {
  const physics = usePhysics2D();
  const respawns = useRespawns();
  const check = __GWEN_DEV__ ? useFallChecks(margin) : undefined;
  const { hero, bounds } = level;
  const limit = bounds.y + bounds.height + margin;
  const place = { x: 0, y: 0, rotation: 0 };
  let under = false;
  onUpdate(() => {
    const id = hero.entityId;
    const was = under;
    // The game may have removed the hero.
    const there = physics.hasBody(id);
    if (there) physics.getPosition(id, place);
    under = there && place.y > limit && !leaves();
    // Once for each fall: a hero that the kit does not move may stay there.
    if (!under || was) return;
    emit("platformer:fall", id);
    const back = respawns.get(id);
    back?.go();
    if (__GWEN_DEV__) check?.(limit, back?.at);
  });
}
