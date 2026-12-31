import { onDisable, useEntityId } from "#gwen/actor";
import { defineHooks, emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { EntityId, InferHooks } from "@gwenjs/schema";
import { Groups } from "../groups.js";
import { useHeroZone } from "../hero-zone.js";

/** What happens between levels: listen to it to change scene, or for a sound. */
export const WorldHooks = /* @__PURE__ */ defineHooks({
  /** The hero goes through a door. */
  "platformer:door": (_door: EntityId, _hero: EntityId): void => undefined,
});

declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof WorldHooks> {}
}

/** What the actor of a door gets: its size, in world units. */
export interface DoorProps {
  readonly w: number;
  readonly h: number;
  /** In a world, the level and the place it leads to: for a sign, or a look of its own. */
  readonly to?: string;
  readonly place?: string;
}

/** Options of {@link useDoor}. */
export interface DoorOptions {
  /** The size of the zone where a hero goes through, in world units. The actor is its centre. */
  w: number;
  h: number;
  /** Asked at each step for each hero in the zone: a key it holds, a button. Default: yes. */
  when?: (hero: EntityId) => boolean;
}

/**
 * A door that a hero goes through by touching it. Call it in the factory of an actor: it makes the
 * collider. It emits `platformer:door` when it opens to a hero: the hero comes in, or `when` turns
 * true. A hero that arrives in an open door is not sent back: it leaves the door first.
 *
 * @example
 * ```ts
 * useDoor({ w: 40, h: 60, when: () => keys.gold > 0 });
 * ```
 */
export function useDoor(options: DoorOptions): void {
  const id = useEntityId("useDoor");
  const { w, h, when = () => true } = options;
  const touched = useHeroZone(id, w, h);
  const physics = usePhysics2D();
  const place = { x: 0, y: 0, rotation: 0 };
  /** The heroes that the door was open to at the last step. None yet: the first one. */
  let before: readonly EntityId[] | undefined;
  onDisable(() => {
    before = undefined;
  });
  onUpdate(() => {
    if (!before) {
      // After a change of scene, the first update comes before the first step of the physics: nobody
      // is there yet. The physics knows who arrived once it knows the door.
      physics.getPosition(id, place);
      const known = physics.pointQuery(place.x, place.y, { groups: Groups.pickup });
      if (!known.includes(id)) return;
    }
    const open = touched().filter(when);
    const came = before ? open.filter((hero) => !before?.includes(hero)) : [];
    before = open;
    for (const hero of came) emit("platformer:door", id, hero);
  });
}
