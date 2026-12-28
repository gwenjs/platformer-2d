// A hero with moves of the kit, above a floor.
import { useHook } from "#gwen/core";
import { expect } from "vitest";
import { Groups } from "../../src/index.js";
import type { PlatformerMotionSettings, PlatformerMovement } from "../../src/index.js";
import { HERO, spawnHero } from "./hero.js";
import type { TestHero } from "./hero.js";
import { openWorld } from "./world.js";
import type { World } from "./world.js";

/** The top of the floor, and the left side of the wall. */
export const FLOOR = 1000;
export const WALL = 100;
export const AT_WALL = WALL - HERO.w / 2;

export interface Stage<Move> {
  readonly world: World;
  readonly hero: TestHero;
  readonly move: Move;
  /** The kinds of the jumps so far. */
  readonly jumps: string[];
}

interface StageOptions extends Partial<PlatformerMotionSettings> {
  readonly x?: number;
  readonly y?: number;
  readonly physicsHz?: number;
}

/** A hero that falls from y = 0, far above a floor. */
export async function stage<Move>(
  moves: (movement: PlatformerMovement) => Move,
  { x = 0, y = 0, physicsHz = 60, ...settings }: StageOptions = {},
): Promise<Stage<Move>> {
  const world = await openWorld(physicsHz);
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  const jumps: string[] = [];
  await world.spawn(2000, 0, () => {
    useHook("platformer:jump", (_hero, kind) => void jumps.push(kind));
  });
  const made: Move[] = [];
  const hero = await spawnHero(world, x, y, settings, (movement) => made.push(moves(movement)));
  const [move] = made;
  if (move === undefined) throw new Error("the hero has no move");
  return { world, hero, move, jumps };
}
/** Presses the jump, holds it for some steps, and lets it go for one. */
export async function press({ world, hero }: Stage<unknown>, steps = 5): Promise<void> {
  hero.hold.jump = true;
  await world.advance(steps);
  hero.hold.jump = false;
  await world.advance(1);
}
export const untilGrounded = async ({ world, hero }: Stage<unknown>): Promise<void> => {
  for (let i = 0; i < 300 && !hero.movement.grounded; i += 1) await world.advance(1);
  expect(hero.movement.grounded).toBe(true);
};
