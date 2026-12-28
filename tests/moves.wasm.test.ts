// The ready moves of the kit, each one alone on a hero, on the real WASM of physics2d.
import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useHook } from "#gwen/core";
import { useBoxCollider } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import {
  createPlatformerMotion,
  Groups,
  useDoubleJump,
  usePlatformerMovement,
} from "../src/index.js";
import type { PlatformerMovement } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import type { TestHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

/** The top of the floor. */
const FLOOR = 1000;

interface Stage<Move> {
  readonly world: World;
  readonly hero: TestHero;
  readonly move: Move;
  /** The kinds of the jumps so far. */
  readonly jumps: string[];
}

/** A hero that falls from y = 0, far above a floor. */
async function stage<Move>(
  moves: (movement: PlatformerMovement) => Move,
  { x = 0, y = 0, ...settings } = {},
): Promise<Stage<Move>> {
  const world = await openWorld();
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
async function press({ world, hero }: Stage<unknown>, steps = 5): Promise<void> {
  hero.hold.jump = true;
  await world.advance(steps);
  hero.hold.jump = false;
  await world.advance(1);
}
const untilGrounded = async ({ world, hero }: Stage<unknown>): Promise<void> => {
  for (let i = 0; i < 300 && !hero.movement.grounded; i += 1) await world.advance(1);
  expect(hero.movement.grounded).toBe(true);
};

describe("useDoubleJump", () => {
  it("jump is pressed twice in the air: it jumps once more, and not twice", async () => {
    const game = await stage((movement) => useDoubleJump(movement));
    await game.world.advance(12);
    await press(game);
    expect(game.jumps).toEqual(["air"]);
    expect(game.hero.movement.velocity.y).toBeLessThan(0);
    await game.world.advance(20);
    await press(game);
    expect(game.jumps).toEqual(["air"]);
    expect(game.hero.movement.velocity.y).toBeGreaterThan(0);
  });

  it("is ready again at each landing, and a jump from the ground spends nothing", async () => {
    const game = await stage((movement) => useDoubleJump(movement), { y: FLOOR - 21 });
    for (const _landing of [1, 2]) {
      await untilGrounded(game);
      await press(game);
      await press(game);
      await press(game);
    }
    expect(game.jumps).toEqual(["ground", "air", "ground", "air"]);
  });

  it("`extra` changes while the game runs: a power to earn, then to lose", async () => {
    const game = await stage((movement) => useDoubleJump(movement, { extra: 0 }));
    const count = async (): Promise<number> => {
      const before = game.jumps.length;
      for (let i = 0; i < 4; i += 1) await press(game);
      return game.jumps.length - before;
    };
    expect(await count()).toBe(0);
    game.move.settings.extra = 2;
    expect(await count()).toBe(2);
    game.move.settings.extra = 1;
    expect(await count()).toBe(0);
  });

  it("from a pool, the hero comes back with its jump", async () => {
    const world = await openWorld();
    let jump = false;
    let movement: PlatformerMovement | undefined;
    const Hero = defineActor("test:pooled-jumper", () => {
      movement = usePlatformerMovement({
        intent: () => ({ x: 0, jumpPressed: jump, jumpHeld: jump }),
      });
      useDoubleJump(movement);
      useBoxCollider({ ...HERO, group: Groups.hero });
      return {};
    });
    await world.engine.use(Hero.plugin);
    const Heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(Heroes.plugin);
    const pool = world.engine.run(() => useActorPool(Heroes));
    for (const _life of [1, 2]) {
      const id = pool.acquire({ at: [0, 0] });
      await world.advance(10);
      jump = true;
      await world.advance(1);
      jump = false;
      expect(movement?.velocity.y).toBe(-600);
      if (id !== null) pool.release(id);
      await world.advance(1);
    }
  });

  it("goes after a rule at -35 and before one at -45, whatever the order of the calls", async () => {
    const world = await openWorld();
    const motion = createPlatformerMotion();
    const asked: number[] = [];
    let gift = true;
    motion.airJump(() => asked.push(-45) < 0, -45);
    await world.spawn(0, 0, () => void useDoubleJump(motion));
    motion.airJump(() => asked.push(-35) > 0 && gift, -35);
    const press = (): number => {
      motion.step(1 / 60, { x: 0, jumpPressed: true, jumpHeld: true }, false);
      return motion.velocity.y;
    };
    // The gift does not spend the double jump. Then it jumps, and -45 is asked at the third press.
    expect(press()).toBe(-600);
    gift = false;
    expect(press()).toBe(-600);
    expect(asked).toEqual([-35, -35]);
    expect(press()).toBe(-575);
    expect(asked).toEqual([-35, -35, -35, -45]);
  });

  it("a teleport in the air does not give the jump back: a landing does", async () => {
    const game = await stage((movement) => useDoubleJump(movement));
    await press(game);
    game.hero.movement.teleport(0, 0);
    await press(game);
    expect(game.jumps).toEqual(["air"]);
    game.hero.movement.teleport(0, FLOOR - 21);
    await untilGrounded(game);
    await press(game);
    await press(game);
    expect(game.jumps).toEqual(["air", "ground", "air"]);
  });

  it("works on the motion alone, in a game with its own collisions", async () => {
    const world = await openWorld();
    const motion = createPlatformerMotion();
    await world.spawn(0, 0, () => void useDoubleJump(motion));
    const speeds = [];
    for (const jumpPressed of [false, true, true]) {
      motion.step(1 / 60, { x: 0, jumpPressed, jumpHeld: true }, false);
      speeds.push(motion.velocity.y);
    }
    expect(speeds).toEqual([25, -600, -575]);
  });
});
