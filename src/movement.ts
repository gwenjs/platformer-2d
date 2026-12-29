import { onDisable, useEntityId } from "#gwen/actor";
import { emit, useEngine } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { useCharacterController, usePhysics2D } from "@gwenjs/physics2d";
import type { UseCharacterControllerHandle } from "@gwenjs/physics2d";
import { keepMotion } from "./hot.js";
import { createPlatformerMotion } from "./motion.js";
import type { PlatformerIntent, PlatformerMotion, PlatformerMotionSettings } from "./motion.js";
import type {} from "./plugin.js";
import { useRespawn } from "./respawn.js";
import { settingsOf } from "./settings.js";

/** Options of {@link usePlatformerMovement}. */
export interface PlatformerMovementOptions extends Partial<PlatformerMotionSettings> {
  /** What moves the hero, read once for each step. */
  intent: () => PlatformerIntent;
}

/** The movement of one hero. */
export interface PlatformerMovement extends Pick<
  PlatformerMotion,
  "settings" | "velocity" | "facing" | "launch" | "airJump" | "takeOver" | "onLand"
> {
  /** The character of physics2d, to read. To move it, use `teleport` of the movement. */
  readonly body: UseCharacterControllerHandle;
  /** `true` on a ground the hero can walk on. */
  readonly grounded: boolean;
  /** Puts the hero at a place, with no speed. */
  teleport(x: number, y: number): void;
  /**
   * Puts the hero back at the last respawn point it touched, or at the start of its level, with no
   * speed. It emits `platformer:respawn`. For a hero that is hurt.
   */
  respawn(): void;
}

/**
 * Run and jump of a platformer hero, on the character controller of physics2d. Call it in a
 * `defineActor` factory, with a collider. It emits `platformer:jump` and `platformer:land`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent(), run: 300 });
 * useBoxCollider({ w: 20, h: 40, group: Groups.hero });
 * ```
 */
export function usePlatformerMovement(options: PlatformerMovementOptions): PlatformerMovement {
  const id = useEntityId("usePlatformerMovement");
  const { intent, ...settings } = options;
  const body = useCharacterController({ stepHeight: 0 });
  const engine = useEngine();
  const motion = createPlatformerMotion(
    settingsOf(settings, engine.tryInject("platformer:settings") ?? {}),
  );
  motion.onJump((kind) => emit("platformer:jump", id, kind));
  motion.onLand(() => emit("platformer:land", id));
  if (__GWEN_DEV__) keepMotion(id, motion);
  const physics = usePhysics2D();
  const place = { x: 0, y: 0, rotation: 0 };
  // The height before the last move, and what that move wanted to add to it. No move yet: a hero
  // that is made with a speed upward, after a hot reload, did not meet a ceiling.
  let from = Number.POSITIVE_INFINITY;
  let wanted = 0;
  onDisable(motion.stop);
  onUpdate((dt) => {
    const wants = intent();
    // In a pause, the last move still waits for its step: it did not meet a ceiling.
    if (dt === 0) return;
    physics.getPosition(id, place);
    back.at ??= [place.x, place.y];
    // `onMeet` says nothing for a tilemap, nor for a body that the hero already touches. So a
    // ceiling is what takes half of a rise: along a slope of 45 degrees, half of it is left.
    // In a fall, `bump` does nothing.
    if (place.y - from > wanted / 2) motion.bump();
    motion.step(dt, wants, body.grounded);
    body.move(motion.velocity, dt);
    from = place.y;
    wanted = motion.velocity.y * dt;
  });
  const teleport = (x: number, y: number): void => {
    body.teleport(x, y);
    motion.stop();
    // In a rule, the rest of the step starts from here.
    place.y = y;
  };
  const respawn = (): void => {
    const [x, y] = back.at ?? [];
    if (x === undefined || y === undefined) return;
    teleport(x, y);
    // The game may call this from anywhere: a button, a timer.
    engine.run(() => emit("platformer:respawn", id));
  };
  const back = useRespawn(id, respawn);
  return {
    body,
    settings: motion.settings,
    velocity: motion.velocity,
    launch: motion.launch,
    airJump: motion.airJump,
    takeOver: motion.takeOver,
    onLand: motion.onLand,
    get facing() {
      return motion.facing;
    },
    get grounded() {
      return body.grounded;
    },
    teleport,
    respawn,
  };
}
