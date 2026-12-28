// What a hero tells its look: a state and a side, from how it moves.
import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useBoxCollider, usePolygonCollider, useStaticBody } from "@gwenjs/physics2d";
import type { LookSubject } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import {
  Groups,
  useDash,
  useHeroSubject,
  useLadder,
  usePatrol,
  usePlatformerMovement,
  useWallSlide,
} from "../src/index.js";
import type { HeroState, PlatformerMovement } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import { AT_WALL, FLOOR, press, stage, untilGrounded, WALL } from "./support/stage.js";
import type { Stage } from "./support/stage.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** The centre of a hero that stands on the floor. */
const STAND = FLOOR - HERO.h / 2;
const plain = (movement: PlatformerMovement): LookSubject<HeroState> =>
  useHeroSubject(movement, HERO);

/** Runs some steps. The states seen, in order, each with the number of its steps. */
async function seen(
  { world, move }: Stage<LookSubject>,
  steps: number,
): Promise<(readonly [string, number])[]> {
  const states: [string, number][] = [];
  for (let i = 0; i < steps; i += 1) {
    await world.advance(1);
    const last = states.at(-1);
    if (last?.[0] === move.state) last[1] += 1;
    else states.push([move.state, 1]);
  }
  return states;
}
const names = (states: readonly (readonly [string, number])[]): string[] =>
  states.map(([state]) => state);

describe("the state of a hero", () => {
  it("is idle from the first step on the ground, runs with the hero, and stops with it", async () => {
    const game = await stage(plain, { y: STAND });
    expect(names(await seen(game, 30))).toEqual(["idle"]);
    game.hero.hold.x = 1;
    const start = await seen(game, 30);
    expect(names(start)).toEqual(["idle", "run"]);
    // The first move is seen at the step after it.
    expect(start[0]?.[1]).toBeLessThanOrEqual(2);
    game.hero.hold.x = -1;
    expect(names(await seen(game, 30))).toEqual(["run"]);
    game.hero.hold.x = 0;
    expect(names(await seen(game, 30))).toEqual(["idle"]);
  });

  it("jumps at the step of the jump, falls from the top, and is on the ground again", async () => {
    const game = await stage(plain, { y: STAND });
    await seen(game, 10);
    game.hero.hold.jump = true;
    const states = await seen(game, 90);
    expect(names(states)).toEqual(["jump", "fall", "idle"]);
    // 600 up against 1500: 0.4 s to the top, 0.4 s back.
    expect(states[0]?.[1]).toBeGreaterThanOrEqual(23);
    expect(states[0]?.[1]).toBeLessThanOrEqual(25);
    expect(states[1]?.[1]).toBeGreaterThanOrEqual(23);
    expect(states[1]?.[1]).toBeLessThanOrEqual(25);
  });

  it("falls soon after a ledge, with no jump", async () => {
    const game = await stage(plain, { y: 480 });
    await game.world.block({ x: 0, y: 520, w: 200, h: 40, group: Groups.ground });
    await untilGrounded(game);
    game.hero.hold.x = 1;
    for (let i = 0; i < 200 && game.hero.movement.grounded; i += 1) await game.world.advance(1);
    expect(game.move.state).toBe("run");
    const [left, fall] = await seen(game, 20);
    expect([left?.[0], fall?.[0]]).toEqual(["run", "fall"]);
    expect(left?.[1]).toBeLessThanOrEqual(4);
  });

  it.each([20, 30, 60, 144])("against a wall it is idle, at %i steps per second", async (hz) => {
    const game = await stage(plain, { x: AT_WALL - 60, y: STAND, physicsHz: hz });
    await game.world.block({ x: WALL + 20, y: 900, w: 40, h: 400, group: Groups.ground });
    await seen(game, hz);
    game.hero.hold.x = 1;
    // 60 units at 240 per second, then the wall.
    expect(names(await seen(game, hz))).toEqual(["idle", "run", "idle"]);
    game.hero.hold.x = 0;
    await seen(game, 10);
    // From the wall it never moved: not one step of a run.
    game.hero.hold.x = 1;
    expect(names(await seen(game, hz))).toEqual(["idle"]);
    game.hero.hold.x = -1;
    expect(names(await seen(game, 10))).toEqual(["idle", "run"]);
  });

  it("never runs when it starts against a wall", async () => {
    const game = await stage(plain, { x: AT_WALL, y: STAND });
    await game.world.block({ x: WALL + 20, y: 900, w: 40, h: 400, group: Groups.ground });
    game.hero.hold.x = 1;
    expect(names(await seen(game, 20))).toEqual(["idle"]);
  });

  it("is idle behind a wall that goes away slowly", async () => {
    const game = await stage(plain, { x: AT_WALL, y: STAND });
    await game.world.spawn(WALL + 20, 900, () => {
      usePatrol({ from: 0, to: 400, speed: 12 });
      useBoxCollider({ w: 40, h: 400, group: Groups.ground });
    });
    game.hero.hold.x = 1;
    expect(names(await seen(game, 60))).toEqual(["idle"]);
    // It follows the wall all the same.
    expect(game.world.at(game.hero.id).x).toBeGreaterThan(AT_WALL + 5);
  });

  it("runs up a slope of 45 degrees", async () => {
    const game = await stage(plain, { y: STAND });
    await game.world.spawn(0, 0, () => {
      useStaticBody();
      const points = [
        { x: 20, y: FLOOR },
        { x: 420, y: FLOOR },
        { x: 420, y: FLOOR - 400 },
      ];
      usePolygonCollider({ points, group: Groups.ground });
    });
    game.hero.hold.x = 1;
    await seen(game, 30);
    expect(names(await seen(game, 30))).toEqual(["run"]);
    expect(game.world.at(game.hero.id).y).toBeLessThan(STAND - 60);
  });

  it("runs on a platform that carries it the other way, and does not when it only stands there", async () => {
    const game = await stage(plain, { y: 480 });
    await game.world.spawn(0, 520, () => {
      usePatrol({ from: -600, to: 600, speed: -150 });
      useBoxCollider({ w: 600, h: 40, group: Groups.ground });
    });
    await seen(game, 20);
    const from = game.world.at(game.hero.id).x;
    expect(names(await seen(game, 20))).toEqual(["idle"]);
    expect(Math.abs(game.world.at(game.hero.id).x - from)).toBeGreaterThan(40);
    game.hero.hold.x = 1;
    await seen(game, 5);
    expect(names(await seen(game, 20))).toEqual(["run"]);
  });

  it("falls from its first step in the air", async () => {
    const game = await stage(plain);
    expect(names(await seen(game, 20))).toEqual(["fall"]);
  });

  it("does not blink when the hero leaves the ground, or its place, for one step", async () => {
    const game = await stage(plain, { y: STAND });
    game.hero.hold.x = 1;
    await seen(game, 20);
    const { x } = game.world.at(game.hero.id);
    // One step with no ground, and a place far behind.
    game.hero.movement.teleport(x - 400, STAND);
    expect(game.hero.movement.grounded).toBe(false);
    expect(names(await seen(game, 20))).toEqual(["run"]);
  });

  it.each([0, 1, 4, 12])(
    "shows no state for one step in a jump %i units under a ceiling",
    async (gap) => {
      const game = await stage(plain, { y: STAND });
      const under = FLOOR - HERO.h - gap;
      await game.world.block({ x: 0, y: under - 20, w: 4000, h: 40, group: Groups.ground });
      game.hero.hold.x = 1;
      await seen(game, 20);
      game.hero.hold.jump = true;
      // The last one is not over.
      const states = (await seen(game, 40)).slice(0, -1);
      expect(states[0]?.[0]).toBe("jump");
      for (const [state, steps] of states) expect([state, steps >= 3]).toEqual([state, true]);
    },
  );

  it("does not blink when the frames are shorter than the steps of the physics", async () => {
    const game = await stage(plain, { y: STAND });
    game.hero.hold.x = 1;
    await seen(game, 20);
    const places = new Set<number>();
    const states = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      await game.world.engine.advance(1 / 200);
      places.add(game.world.at(game.hero.id).x);
      states.add(game.move.state);
    }
    // Most frames move nobody.
    expect(places.size).toBeLessThan(40);
    expect([...states]).toEqual(["run"]);
  });

  it("stays the same in a pause", async () => {
    const game = await stage(plain, { y: STAND });
    game.hero.hold.x = 1;
    await seen(game, 20);
    for (let i = 0; i < 20; i += 1) await game.world.engine.advance(0);
    expect(game.move.state).toBe("run");
    expect(names(await seen(game, 10))).toEqual(["run"]);
  });

  it("is the one of each hero", async () => {
    const game = await stage(plain, { y: STAND });
    const subjects: LookSubject[] = [];
    const other = await spawnHero(game.world, 300, STAND, {}, (movement) => {
      subjects.push(plain(movement));
    });
    other.hold.x = -1;
    await game.world.advance(10);
    const looks = [game.move, ...subjects].map(({ state, facing }) => [state, facing]);
    expect(looks).toEqual([
      ["idle", 1],
      ["run", -1],
    ]);
  });
});

describe("the states of the moves", () => {
  it("are the names that the game gives, while each move is active", async () => {
    const pad = { dash: false };
    const game = await stage(
      (movement) => {
        const slide = useWallSlide(movement);
        const climb = useLadder(movement);
        const dash = useDash(movement, { pressed: () => pad.dash });
        return useHeroSubject(movement, { ...HERO, moves: { slide, climb, dash } });
      },
      { x: AT_WALL - 5 },
    );
    await game.world.block({ x: WALL + 20, y: 0, w: 40, h: 4000, group: Groups.ground });
    await game.world.block({ x: WALL - 30, y: 600, w: 60, h: 760, group: Groups.ladder });
    game.hero.hold.x = 1;
    expect(names(await seen(game, 60))).toEqual(["fall", "slide"]);
    game.hero.hold.y = 1;
    await seen(game, 200);
    expect(game.move.state).toBe("climb");
    game.hero.hold.x = 0;
    pad.dash = true;
    await game.world.advance(1);
    expect(game.move.state).toBe("dash");
    pad.dash = false;
    // 0.15 s, then the ladder is not under the hero any more.
    expect(names(await seen(game, 10))[0]).toBe("dash");
    expect(game.move.state).toBe("climb");
  });

  it("a ladder with no name is a jump or a fall", async () => {
    const game = await stage(
      (movement) => {
        useLadder(movement);
        return plain(movement);
      },
      { y: 200 },
    );
    await game.world.block({ x: 0, y: 300, w: 60, h: 600, group: Groups.ladder });
    game.hero.hold.y = -1;
    await seen(game, 10);
    expect(game.move.state).toBe("jump");
    game.hero.hold.y = 1;
    await seen(game, 10);
    expect(game.move.state).toBe("fall");
  });
});

describe("the side of a hero", () => {
  it("is the way it goes, and stays when it stops", async () => {
    const game = await stage(plain, { y: STAND });
    expect(game.move.facing).toBe(1);
    game.hero.hold.x = -1;
    await seen(game, 5);
    expect(game.move.facing).toBe(-1);
    game.hero.hold.x = 0;
    await seen(game, 5);
    expect(game.move.facing).toBe(-1);
    game.hero.hold.x = 0.2;
    await seen(game, 1);
    expect(game.move.facing).toBe(1);
  });

  it("is away from the wall in a jump from it, with the key still to the wall", async () => {
    const game = await stage(
      (movement) => {
        useWallSlide(movement);
        return plain(movement);
      },
      { x: AT_WALL - 5 },
    );
    await game.world.block({ x: WALL + 20, y: 0, w: 40, h: 4000, group: Groups.ground });
    game.hero.hold.x = 1;
    await seen(game, 60);
    expect(game.move.facing).toBe(1);
    await press(game, 3);
    expect(game.hero.movement.facing).toBe(1);
    expect(game.move.facing).toBe(-1);
  });
});

describe("a hero of a pool", () => {
  /** One hero that pushes to the right, and a floor far to the right with a wall in front of it. */
  async function pooled() {
    const world = await openWorld();
    const subjects: LookSubject<HeroState>[] = [];
    const Hero = defineActor("test:hero", () => {
      const movement = usePlatformerMovement({
        intent: () => ({ x: 1, jumpPressed: false, jumpHeld: false }),
      });
      useBoxCollider({ ...HERO, group: Groups.hero });
      subjects.push(plain(movement));
      return {};
    });
    await world.engine.use(Hero.plugin);
    const heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(heroes.plugin);
    const pool = world.engine.run(() => useActorPool(heroes));
    await world.block({ x: 2000, y: FLOOR + 20, w: 400, h: 40, group: Groups.ground });
    await world.block({ x: 2000 + HERO.w, y: STAND, w: HERO.w, h: HERO.h, group: Groups.ground });
    /** Runs one life, step by step. The states it shows. */
    const life = async (at: [number, number], steps: number): Promise<HeroState[]> => {
      const id = pool.acquire({ at });
      const [subject] = subjects;
      if (id === null || subject === undefined) throw new Error("the hero did not start");
      const states: HeroState[] = [];
      for (let i = 0; i < steps; i += 1) {
        await world.advance(1);
        states.push(subject.state);
      }
      pool.release(id);
      await world.advance(2);
      expect(subject.state).toBe("idle");
      return states;
    };
    return life;
  }

  it("comes back with no run nor fall of its last life", async () => {
    const life = await pooled();
    expect((await life([0, 0], 30)).at(-1)).toBe("fall");
    // It stands far to the right, and pushes against a wall.
    expect(new Set(await life([2000, STAND], 10))).toEqual(new Set(["idle"]));
  });

  it("falls from its first step in the air, after a life on the ground", async () => {
    const life = await pooled();
    await life([2000, STAND], 10);
    // One step: its fall has just begun.
    expect(await life([0, 0], 1)).toEqual(["fall"]);
    expect(new Set(await life([0, 0], 10))).toEqual(new Set(["fall"]));
  });
});

it("a subject has the size and the order that the game gives", async () => {
  const game = await stage((movement) => useHeroSubject(movement, { w: 20, h: 40, order: 3 }));
  expect(game.move).toMatchObject({ w: 20, h: 40, order: 3 });
});
