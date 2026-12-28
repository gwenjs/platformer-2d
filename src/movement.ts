import { onDisable, useEntityId } from "#gwen/actor";
import { emit } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { useCharacterController } from "@gwenjs/physics2d";
import type { UseCharacterControllerHandle } from "@gwenjs/physics2d";
import { createPlatformerMotion } from "./motion.js";
import type { PlatformerIntent, PlatformerMotion, PlatformerMotionSettings } from "./motion.js";

/** Options of {@link usePlatformerMovement}. */
export interface PlatformerMovementOptions extends Partial<PlatformerMotionSettings> {
  /** What moves the hero, read once for each step. */
  intent: () => PlatformerIntent;
}

/** The movement of one hero. */
export interface PlatformerMovement extends Pick<
  PlatformerMotion,
  "settings" | "velocity" | "facing"
> {
  /** The character of physics2d: its ground, and `onMeet` for what the hero meets. */
  readonly body: UseCharacterControllerHandle;
  /** `true` on a ground the hero can walk on. */
  readonly grounded: boolean;
  /** Puts the hero at a place, with no speed. */
  teleport(x: number, y: number): void;
}

/** How much a contact points down to be a ceiling: 45 degrees. */
const CEILING = Math.SQRT1_2;

/**
 * Run and jump of a platformer hero, on the character controller of physics2d. Call it in a
 * `defineActor` factory, with a collider. It emits `platformer:jump` and `platformer:land`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: myKeys, run: 300 });
 * useBoxCollider({ w: 20, h: 40, group: Groups.hero });
 * ```
 */
export function usePlatformerMovement(options: PlatformerMovementOptions): PlatformerMovement {
  const id = useEntityId("usePlatformerMovement");
  const { intent, ...settings } = options;
  const body = useCharacterController({ stepHeight: 0 });
  const motion = createPlatformerMotion(settings);
  motion.onJump((kind) => emit("platformer:jump", id, kind));
  motion.onLand(() => emit("platformer:land", id));
  // The normal points toward the hero.
  body.onMeet((_other, contact) => {
    if (contact.normalY > CEILING) motion.bump();
  });
  onDisable(motion.stop);
  onUpdate((dt) => {
    motion.step(dt, intent(), body.grounded);
    body.move(motion.velocity, dt);
  });
  return {
    body,
    settings: motion.settings,
    velocity: motion.velocity,
    get facing() {
      return motion.facing;
    },
    get grounded() {
      return body.grounded;
    },
    teleport(x, y) {
      body.teleport(x, y);
      motion.stop();
    },
  };
}
