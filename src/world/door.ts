import { onDisable, useSelf } from "#gwen/actor";
import { defineHooks, emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import type { EntityId, InferHooks } from "@gwenjs/schema";
import { useHeroZone } from "../hero-zone.js";

/** What happens between levels: listen to it to change scene, or for a sound. */
export const WorldHooks = /* @__PURE__ */ defineHooks({
  /** The hero goes through a door. */
  "platformer:door": (_door: EntityId, _hero: EntityId): void => undefined,
});

declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof WorldHooks> {}
}

/** What the ready `Door` gets: its size, in world units. */
export interface DoorProps {
  readonly w: number;
  readonly h: number;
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
 * true. A hero that is there when the door is made has just come through: it is not sent back.
 *
 * @example
 * ```ts
 * useDoor({ w: 40, h: 60, when: () => keys.gold > 0 });
 * ```
 */
export function useDoor(options: DoorOptions): void {
  const { w, h, when = () => true } = options;
  const { id } = useSelf();
  const touched = useHeroZone(w, h);
  /** The heroes that the door was open to at the last step. None yet: the first step. */
  let before: readonly EntityId[] | undefined;
  onDisable(() => {
    before = undefined;
  });
  onUpdate(() => {
    const open = touched().filter(when);
    const came = before ? open.filter((hero) => !before?.includes(hero)) : [];
    before = open;
    for (const hero of came) emit("platformer:door", id, hero);
  });
}
