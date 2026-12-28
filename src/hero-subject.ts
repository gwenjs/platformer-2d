import { onDisable, useEntityId } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { LookSubject } from "@gwenjs/schema";
import type { PlatformerMovement } from "./movement.js";
import type { PlatformerMove } from "./moves.js";

/** What a hero does, with no move beside the run and the jump. */
export type HeroState = "idle" | "run" | "jump" | "fall";

/** Options of {@link useHeroSubject}. */
export interface HeroSubjectOptions<Move extends string = never> {
  /** Size of the hero in world units: the one of its collider. */
  readonly w: number;
  readonly h: number;
  /** The place of the hero among the others, for its look. */
  readonly order?: number;
  /** A state for each move, under the name you give it. It is the state while the move is active. */
  readonly moves?: Readonly<Record<Move, Pick<PlatformerMove<unknown>, "active">>>;
}

/**
 * No state is shown for less than this. A hero with no ground, or that does not go on, for less than
 * this does the same as before.
 */
const DOUBT = 0.05;
/** A hero that does less than this part of the way it wants is stopped by a wall. */
const STOPPED = 0.1;

/**
 * What a hero tells its look: a state and a side, from how it moves and never from the keys. A hero
 * that the player pushes against a wall does not run. Call it after the movement and the moves.
 *
 * @example
 * ```ts
 * const movement = usePlatformerMovement({ intent: usePlayerIntent() });
 * const climb = useLadder(movement);
 * const subject = useHeroSubject(movement, { w: 20, h: 40, moves: { climb } });
 * ```
 */
export function useHeroSubject<Move extends string = never>(
  movement: PlatformerMovement,
  options: HeroSubjectOptions<Move>,
): LookSubject<HeroState | Move> {
  const id = useEntityId("useHeroSubject");
  const physics = usePhysics2D();
  const { moves, ...rest } = options;
  const names: Move[] = [];
  for (const name in moves) names.push(name);
  const place = { x: 0, y: 0, rotation: 0 };
  // The place before the last move, and what that move wanted to add to it.
  let from = 0;
  let wanted = 0;
  /** Time with no ground, and time since the hero last went on. */
  let air = DOUBT;
  let still = DOUBT;
  let facing: -1 | 1 = 1;
  let state: HeroState | Move = "idle";
  /** How long it has been shown. */
  let shown = DOUBT;

  const next = (): HeroState | Move => {
    const active = names.find((name) => moves?.[name].active);
    if (active !== undefined) return active;
    const { x, y } = movement.velocity;
    if (y < 0) return "jump";
    if (!movement.grounded) return air < DOUBT ? state : "fall";
    return x !== 0 && still < DOUBT ? "run" : "idle";
  };

  onUpdate((dt) => {
    const { x } = movement.velocity;
    physics.getPosition(id, place);
    if ((place.x - from) * Math.sign(wanted) > Math.abs(wanted) * STOPPED) still = 0;
    if (movement.grounded) air = 0;
    if (x !== 0) facing = x < 0 ? -1 : 1;
    const now = next();
    if (now !== state && shown >= DOUBT) {
      state = now;
      shown = 0;
    }
    // After the state: one long step is a doubt too.
    shown += dt;
    still += dt;
    air += dt;
    from = place.x;
    wanted = x * dt;
  });
  onDisable(() => {
    state = "idle";
    shown = air = still = DOUBT;
    wanted = 0;
  });
  return {
    ...rest,
    get state() {
      return state;
    },
    get facing() {
      return facing;
    },
  };
}
