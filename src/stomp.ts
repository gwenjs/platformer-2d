import { useEntityId, useSelf } from "#gwen/actor";
import { emit, useHook } from "#gwen/core";
import { onAfterUpdate } from "#gwen/system";
import type { Contact2D } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups } from "./groups.js";
import type { PlatformerMovement } from "./movement.js";

/** Options of {@link useStomper}. */
export interface StomperOptions {
  /** Upward speed of the hero after a stomp, in world units per second. Default 400. */
  bounce?: number;
  /**
   * An enemy touches the hero, and not from under its feet. The normal of `contact` points toward
   * the hero: `contact.normalX` is the side to throw it to.
   */
  onHurt?: (enemy: EntityId, contact: Contact2D) => void;
}

/** Just under the normal of a side of 45 degrees: up to there, the hero lands on it. */
const ON_TOP = -0.7;

/**
 * The side of the hero: it bounces on what it lands on, and is hurt by what touches it elsewhere.
 * An enemy is any actor with a collider in `Groups.enemy`, of the kit or of the game. Call it in the
 * factory of the hero. It emits `platformer:stomp` and `platformer:hurt`, once for each meeting.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useStomper(movement, { onHurt: () => movement.teleport(0, 0) });
 * ```
 */
export function useStomper(movement: PlatformerMovement, options: StomperOptions = {}): void {
  const id = useEntityId("useStomper");
  const { bounce = 400, onHurt } = options;
  movement.body.onMeet((other, contact) => {
    if (contact.otherGroup?.membership !== Groups.enemy.membership) return;
    if (contact.normalY < ON_TOP) {
      movement.launch({ y: -bounce });
      emit("platformer:stomp", other, id);
    } else {
      emit("platformer:hurt", id, other);
      onHurt?.(other, contact);
    }
  });
}

/**
 * The side of the enemy: what it does when a hero lands on it. Call it in the factory of an actor
 * with a collider in `Groups.enemy`.
 * @param onStomp - Called at the end of the frame, once even if two heroes land together. Default:
 * the enemy ends, or goes back to its pool.
 */
export function useStompable(onStomp?: (hero: EntityId) => void): void {
  const self = useSelf();
  const answer = onStomp ?? self.release;
  let by: EntityId | undefined;
  useHook("platformer:stomp", (enemy, hero) => {
    if (enemy === self.id) by ??= hero;
  });
  // The event comes from the middle of the move of the hero. Every listener finds the enemy alive.
  onAfterUpdate(() => {
    if (by === undefined) return;
    const hero = by;
    by = undefined;
    answer(hero);
  });
}
