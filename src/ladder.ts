import { onDisable, useEntityId } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import { castRay, usePhysics2D } from "@gwenjs/physics2d";
import type { RaycastResult } from "@gwenjs/physics2d";
import { Groups } from "./groups.js";
import type { PlatformerMotion } from "./motion.js";
import { LADDER } from "./moves.js";
import type { PlatformerMove } from "./moves.js";

/** Settings of {@link useLadder}. */
export interface LadderSettings {
  /** Speed of the climb, and to the side on the ladder. In world units per second. */
  speed: number;
}

/**
 * A hero that climbs, with the `y` of its intent. A ladder is a collider of `Groups.ladder`: the
 * hero is on it when its centre is. Call it after `usePlatformerMovement`.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * useLadder(movement, { speed: 90 });
 * ```
 */
export function useLadder(
  movement: Pick<PlatformerMotion, "takeOver" | "airJump" | "launch">,
  options: Partial<LadderSettings> = {},
): PlatformerMove<LadderSettings> {
  const id = useEntityId("useLadder");
  const physics = usePhysics2D();
  const { speed = 120 } = options;
  const settings = { speed };
  const place = { x: 0, y: 0, rotation: 0 };
  const origin = { x: 0, y: 0 };
  // A ray with no length is one point.
  const ray = { origin, direction: { x: 0, y: 1 }, maxDist: 0, groups: Groups.ladder };
  let found: RaycastResult | undefined;
  const onLadder = (y: number): boolean => {
    origin.x = place.x;
    origin.y = y;
    found = castRay(physics, ray, found);
    return found.hit;
  };
  let climbing = false;
  /** It jumped, or a hit threw it: a key that is still down does not take the ladder again. */
  let away = false;
  let jumps = false;
  /** The `y` of the last step, and the speed that this rule wrote there. */
  let held = 0;
  const wrote = { x: 0, y: 0 };
  let took = false;
  let active = false;

  movement.takeOver(({ dt, intent, velocity, grounded }) => {
    const y = intent.y ?? 0;
    // The key for up is one for the jump too: the step where it goes down is not a jump here.
    const jump = intent.jumpPressed && !(y < 0 && held >= 0);
    held = y;
    // A speed of 0 is a stop, by a ceiling for example: that is not a hit.
    const { x: vx, y: vy } = velocity;
    const hit = (vx !== wrote.x && vx !== 0) || (vy !== wrote.y && vy !== 0);
    jumps = climbing && jump && !hit;
    if (climbing && (jump || hit)) {
      climbing = false;
      away = true;
    }
    if (y === 0) away = false;
    if (y !== 0 && Math.abs(y) >= Math.abs(intent.x) && velocity.y >= 0 && !jump && !away)
      climbing = true;

    physics.getPosition(id, place);
    if ((grounded && y >= 0) || !onLadder(place.y)) climbing = false;
    if (!climbing) return false;
    took = true;
    wrote.x = intent.x * settings.speed;
    wrote.y = y * settings.speed;
    // At the top, the centre of the hero stays on the ladder.
    if (y < 0 && !onLadder(place.y + wrote.y * dt)) wrote.y = 0;
    // A launch forgets the press and the ground: the up key does not jump once off the ladder.
    movement.launch({ y: wrote.y });
    velocity.x = wrote.x;
    return true;
  }, LADDER);
  movement.airJump(() => jumps, LADDER);

  onUpdate((dt) => {
    if (dt === 0) return;
    // Another rule had this step.
    if (!took) climbing = false;
    active = took;
    took = false;
  });
  onDisable(() => {
    climbing = active = false;
  });
  return {
    settings,
    get active() {
      return active;
    },
  };
}
