import { defineHooks } from "#gwen/core";
import type { EntityId, InferHooks } from "@gwenjs/schema";

/** What happens in a platformer: listen to it for a sound, a score or an effect. */
export const PlatformerHooks = /* @__PURE__ */ defineHooks({
  /** The hero jumps, from the ground or in the air. */
  "platformer:jump": (_hero: EntityId, _kind: "ground" | "air"): void => undefined,
  /** The hero touches the ground again. */
  "platformer:land": (_hero: EntityId): void => undefined,
  /** The hero lands on an enemy. */
  "platformer:stomp": (_enemy: EntityId, _hero: EntityId): void => undefined,
  /** The hero is hurt by an enemy. */
  "platformer:hurt": (_hero: EntityId, _enemy: EntityId): void => undefined,
  /** The hero takes a coin. */
  "platformer:coin": (_coin: EntityId, _hero: EntityId): void => undefined,
  /** The hero fell out of its level: it goes back, with `platformer:respawn`. */
  "platformer:fall": (_hero: EntityId): void => undefined,
  /** The hero touches a respawn point: from now on, it comes back there. */
  "platformer:respawn-point": (_point: EntityId, _hero: EntityId): void => undefined,
  /** The hero is back at its respawn point, or at the start of its level: take a life here. */
  "platformer:respawn": (_hero: EntityId): void => undefined,
  /**
   * Dev only. You saved the level: it is made again, and the kit counts from 0. Listen to it to put
   * back what your game counts.
   */
  "platformer:reload": (_hero: EntityId): void => undefined,
});

declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof PlatformerHooks> {}
}
