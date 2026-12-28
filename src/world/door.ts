import { defineHooks } from "#gwen/core";
import type { EntityId, InferHooks } from "@gwenjs/schema";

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
  /** Asked at each step while a hero is in the zone: a key it holds, a button. Default: yes. */
  when?: (hero: EntityId) => boolean;
}

/**
 * A door that a hero goes through by touching it. Call it in the factory of an actor: it makes the
 * collider. It emits `platformer:door` once, and once more after the hero left the zone.
 *
 * @example
 * ```ts
 * useDoor({ w: 40, h: 60, when: () => keys.gold > 0 });
 * ```
 */
export function useDoor(_options: DoorOptions): void {}
