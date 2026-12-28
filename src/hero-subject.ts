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

/** What a hero tells its look. */
export function useHeroSubject<Move extends string = never>(
  _movement: PlatformerMovement,
  { w, h }: HeroSubjectOptions<Move>,
): LookSubject<HeroState | Move> {
  return { w, h, facing: 1, state: "idle" };
}
