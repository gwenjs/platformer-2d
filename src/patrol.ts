import { onDisable, useEntityId, useTransform } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import { useKinematicBody } from "@gwenjs/physics2d";
import type { KinematicBodyHandle } from "@gwenjs/physics2d";

/** Options of {@link usePatrol}: a path between two places. */
export interface PatrolOptions {
  /** The two ends, in world units: two x, or two y with `vertical`. */
  readonly from: number;
  readonly to: number;
  /** In world units per second. Below 0, it goes to `from` first. */
  readonly speed: number;
  /** `true`: up and down. Default: left and right. */
  readonly vertical?: boolean;
}

/** Closer than this, in world units, it is at the end: a place in the physics is not exact. */
const THERE = 0.01;

/**
 * Goes back and forth between two places: an enemy that walks, or a platform that carries the hero.
 * Call it in the factory of an actor, with a collider. It makes the kinematic body of the actor.
 * @returns That body: `velocity` says where it goes.
 *
 * @example
 * ```ts
 * usePatrol({ from: 100, to: 400, speed: 80 });
 * useBoxCollider({ w: 160, h: 20, oneWay: true, group: Groups.ground });
 * ```
 */
export function usePatrol(options: PatrolOptions): KinematicBodyHandle {
  useEntityId("usePatrol");
  const { from, to, speed, vertical = false } = options;
  const { world } = useTransform();
  const body = useKinematicBody();
  const first = speed < 0 ? from : to;
  let target = first;
  onDisable(() => {
    target = first;
  });
  onUpdate((dt) => {
    if (dt === 0) return;
    // The body is one step behind: the last speed is still to come.
    const current = vertical ? body.velocity.y : body.velocity.x;
    const place = (vertical ? world.y : world.x) + current * dt;
    // When the length of a step changes, it can go past the end: it then goes away from it.
    const arrived = Math.abs(target - place) < THERE || (target - place) * current < 0;
    if (arrived) target = target === to ? from : to;
    const left = target - place;
    // The last step is shorter, to stop right at the end.
    const next = Math.sign(left) * Math.min(Math.abs(speed), Math.abs(left) / dt);
    body.setVelocity(vertical ? 0 : next, vertical ? next : 0);
  });
  return body;
}
