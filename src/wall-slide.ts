import { onDisable, useEntityId } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlatformerMovement } from "./movement.js";
import { WALL_SLIDE } from "./moves.js";
import type { PlatformerMove } from "./moves.js";

/** Settings of {@link useWallSlide}. Speeds in world units per second, times in seconds. */
export interface WallSlideSettings {
  /** The fastest fall along a wall. 0: the hero holds on to it. */
  speed: number;
  /** Speed away from the wall, at a jump from it. */
  push: number;
  /** The player steers again this long after a jump from a wall. */
  pushTime: number;
}

/** A time that ends on a step counts, as in the motion. */
const ROUNDING = 1e-6;
const SPENT = -1;

/**
 * A hero that the player pushes against a wall falls slowly, and jumps away from it. A wall is what
 * stops the hero: a block, a tilemap, a crate. Call it after `usePlatformerMovement`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useWallSlide(movement, { speed: 60 });
 * ```
 */
export function useWallSlide(
  movement: PlatformerMovement,
  options: Partial<WallSlideSettings> = {},
): PlatformerMove<WallSlideSettings> {
  const id = useEntityId("useWallSlide");
  const physics = usePhysics2D();
  const { speed = 80, push = 300, pushTime = 0.15 } = options;
  const settings = { speed, push, pushTime };
  const place = { x: 0, y: 0, rotation: 0 };
  // The place before the last move, and what that move wanted to add to it.
  let from = 0;
  let wanted = 0;
  /** The speed that the player asks for. */
  let steered = 0;
  /** The speed to the side after the last step. */
  let seen = 0;
  /** The side of the wall at this step, then at the last one. 0: none. */
  let wall = 0;
  let before = 0;
  /** The side of the last wall, and the time left to jump from it. */
  let side = 0;
  let near = SPENT;
  let took = false;
  let active = false;
  // The jump from a wall: time left before the player steers, and the speed of the hero until then.
  let left = 0;
  let pushed = 0;
  let rise = 0;

  movement.takeOver(({ dt, intent, velocity, grounded }) => {
    const { coyoteTime, gravity, run } = movement.settings;
    physics.getPosition(id, place);
    steered = intent.x * run;
    // A hit since the last step, or a teleport, which stops the hero: the wall may be far.
    const moved = velocity.x !== seen || (velocity.x === 0 && velocity.y === 0);
    if (grounded || moved) near = SPENT;
    // As a ceiling for the movement: a wall takes half of a move.
    const to = Math.sign(intent.x);
    const stopped = (place.x - from) * to < Math.abs(wanted) / 2;
    if (!grounded && !moved && to === Math.sign(wanted) && stopped) {
      wall = side = to;
      near = coyoteTime;
    }

    // At the first step on the wall and at a press, a jump may start: it wants a free step.
    if (wall !== 0 && wall === before && velocity.y >= 0 && !intent.jumpPressed) {
      took = true;
      velocity.x = steered;
      velocity.y = Math.min(velocity.y + gravity * dt, settings.speed);
      return true;
    }
    if (pushed === 0) return false;
    left -= dt;
    // Something else moves the hero now: a landing, a hit, one more jump.
    if (velocity.x !== pushed || velocity.y < rise) pushed = 0;
    rise = velocity.y;
    if (pushed === 0 || left > ROUNDING || intent.jumpPressed) return false;
    // To take one step is what gives the run back to the player.
    pushed = 0;
    velocity.x = steered;
    velocity.y += gravity * dt;
    return true;
  }, WALL_SLIDE);

  movement.airJump(() => {
    if (near < -ROUNDING) return false;
    near = SPENT;
    pushed = -side * settings.push;
    left = settings.pushTime;
    rise = -movement.settings.jump;
    // With an `x`, 0 too, the player does not steer.
    movement.launch(pushed === 0 ? { y: rise } : { x: pushed, y: rise });
    return true;
  }, WALL_SLIDE);

  // After the step of the movement. A rule that is not asked at a step sees no wall there.
  onUpdate((dt) => {
    if (dt === 0) return;
    const { x } = movement.velocity;
    physics.getPosition(id, place);
    from = place.x;
    // A new speed that the player did not ask for: a launch, maybe after the move of this step.
    const thrown = x !== steered && x !== seen;
    wanted = thrown ? 0 : x * dt;
    near = thrown ? SPENT : near - dt;
    seen = x;
    before = wall;
    wall = 0;
    active = took;
    took = false;
  });
  onDisable(() => {
    active = false;
  });
  return {
    settings,
    get active() {
      return active;
    },
  };
}
