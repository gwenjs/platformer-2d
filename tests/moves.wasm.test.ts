// The ready moves of the kit, each one alone on a hero, on the real WASM of physics2d.
import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useHook } from "#gwen/core";
import { onUpdate } from "#gwen/system";
import { buildTilemapPhysicsChunks, useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import {
  createPlatformerMotion,
  Groups,
  useDoubleJump,
  usePlatformerMovement,
  useWallSlide,
} from "../src/index.js";
import type { PlatformerMove, PlatformerMovement, WallSlideSettings } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import type { TestHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

/** The top of the floor, and the left side of the wall. */
const FLOOR = 1000;
const WALL = 100;
const AT_WALL = WALL - HERO.w / 2;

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

describe("useWallSlide", () => {
  const slider = (settings = {}) =>
    stage((movement) => useWallSlide(movement, settings), { x: AT_WALL - 5 });
  type Slider = Awaited<ReturnType<typeof slider>>;
  const wall = ({ world }: Slider) =>
    world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
  /** A hero that slides along the wall. */
  async function sliding(settings = {}): Promise<Slider> {
    const game = await slider(settings);
    await wall(game);
    game.hero.hold.x = 1;
    await game.world.advance(20);
    expect(game.move.active).toBe(true);
    return game;
  }

  it.each([
    ["a wall", wall],
    [
      "a tilemap",
      async ({ world }: Slider) => {
        const map = { tiles: Array(80).fill(1), mapWidthTiles: 2, mapHeightTiles: 40 };
        const made = buildTilemapPhysicsChunks({ ...map, tileSizePx: 50 });
        for (const chunk of made.chunks)
          world.engine.inject("physics2d").loadTilemapPhysicsChunk(chunk, WALL, -500);
      },
    ],
    [
      "a crate that floats beside it",
      ({ world }: Slider) =>
        world.spawn(WALL + 20, 0, () => {
          useDynamicBody({ fixedRotation: true, gravityScale: 0 });
          useBoxCollider({ w: 40, h: 1000, group: Groups.prop });
        }),
    ],
  ])("pushed against %s, the hero falls at `speed`, and not faster", async (_what, add) => {
    const game = await slider();
    await add(game);
    game.hero.hold.x = 1;
    await game.world.advance(20);
    const from = game.world.at(game.hero.id).y;
    await game.world.advance(60);
    expect(game.world.at(game.hero.id).y - from).toBeCloseTo(80, 0);
    expect(game.move.active).toBe(true);
    game.move.settings.speed = 0;
    await game.world.advance(2);
    const held = game.world.at(game.hero.id).y;
    await game.world.advance(30);
    expect(game.world.at(game.hero.id).y).toBeCloseTo(held);
  });

  it("does nothing when the player does not push, in the air alone, on the ground or in a rise", async () => {
    const game = await sliding();
    const { hero, world, move } = game;
    hero.hold.x = 0;
    await world.advance(2);
    expect([move.active, hero.movement.velocity.y]).toEqual([false, 130]);
    hero.movement.teleport(-500, 0);
    hero.hold.x = 1;
    await world.advance(10);
    expect([move.active, hero.movement.velocity.y]).toEqual([false, 250]);
    hero.movement.teleport(AT_WALL - 1, 0);
    hero.movement.launch({ y: -600 });
    await world.advance(10);
    expect([move.active, hero.movement.velocity.y]).toEqual([false, -375]);
    hero.movement.teleport(AT_WALL - 1, FLOOR - 21);
    await world.advance(10);
    expect([move.active, hero.movement.grounded]).toEqual([false, true]);
  });

  it("jumps away from the wall, as high as a jump, and is steered again after `pushTime`", async () => {
    const game = await sliding();
    const { hero, world, jumps } = game;
    const from = world.at(hero.id);
    hero.hold.jump = true;
    const speeds = [];
    let height = 0;
    for (let i = 0; i < 40; i += 1) {
      await world.advance(1);
      speeds.push(hero.movement.velocity.x);
      height = Math.max(height, from.y - world.at(hero.id).y);
    }
    expect(jumps).toEqual(["air"]);
    // 0.15 s at 60 steps per second, then the run toward the wall, that is still held.
    expect(speeds.slice(0, 10)).toEqual([...Array(9).fill(-300), 240]);
    expect(height).toBeCloseTo(125, -1);
  });

  it("a `pushTime` of 0 gives the hero back at the next step", async () => {
    const { hero, world } = await sliding({ pushTime: 0 });
    hero.hold.jump = true;
    await world.advance(1);
    expect(hero.movement.velocity.x).toBe(-300);
    await world.advance(1);
    expect(hero.movement.velocity).toEqual({ x: 240, y: -575 });
  });

  it.each([
    [0.15, "climbs one wall alone, jump after jump"],
    [0.4, "cannot climb one wall alone"],
  ])("with a `pushTime` of %f, the hero %s", async (pushTime, what) => {
    const { hero, world, move, jumps } = await sliding({ pushTime });
    const from = world.at(hero.id).y;
    for (let i = 0; i < 180; i += 1) {
      hero.hold.jump = move.active;
      await world.advance(1);
    }
    expect(jumps.length).toBeGreaterThan(2);
    const climbed = from - world.at(hero.id).y;
    expect(climbed > 100).toBe(what.startsWith("climbs"));
    expect(climbed < 0).toBe(what.startsWith("cannot"));
  });

  it("a `push` of 0 jumps along the wall, and the player still steers", async () => {
    const { hero, world, jumps } = await sliding({ push: 0 });
    hero.hold.jump = true;
    await world.advance(1);
    hero.hold.x = -1;
    await world.advance(2);
    expect(jumps).toEqual(["air"]);
    expect(hero.movement.velocity).toEqual({ x: -240, y: -550 });
  });

  it("a hit in the jump from a wall holds the hero, as any hit", async () => {
    const { hero, world } = await sliding();
    hero.hold.jump = true;
    await world.advance(3);
    hero.movement.launch({ x: -500, y: -300 });
    await world.advance(20);
    expect(hero.movement.velocity.x).toBe(-500);
  });

  it.each([
    [-25, "rule"],
    [-35, "slide"],
  ])("a rule of the game at %i: the %s has the step and the jump", async (priority, first) => {
    const game = await slider();
    const { hero, world, move } = game;
    await wall(game);
    const { airJump, launch, takeOver } = hero.movement;
    takeOver(({ velocity }) => {
      velocity.x = 240;
      velocity.y = 10;
      return !hero.hold.jump;
    }, priority);
    airJump(() => {
      launch({ y: -50 });
      return true;
    }, priority);
    hero.hold.x = 1;
    await world.advance(20);
    expect([move.active, hero.movement.velocity.y]).toEqual(
      first === "slide" ? [true, 80] : [false, 10],
    );
    hero.hold.jump = true;
    await world.advance(1);
    expect(hero.movement.velocity.y).toBe(first === "slide" ? -600 : -50);
  });

  it("a hero that a teleport or a hit took away from its side has no wall there", async () => {
    const { hero, world, jumps } = await slider();
    const press = async (): Promise<void> => {
      hero.hold.jump = true;
      await world.advance(1);
      hero.hold.jump = false;
      await world.advance(1);
    };
    hero.hold.x = 1;
    await world.advance(10);
    hero.movement.teleport(-500, 0);
    await press();
    hero.hold.x = -1;
    await world.advance(10);
    hero.movement.launch({ x: 300 });
    hero.hold.x = 1;
    await press();
    expect(jumps).toEqual([]);
  });

  it.each([
    [0.1, 6, ["air"]],
    [0.1, 7, []],
    [0.6, 36, ["air"]],
    [0, 1, []],
  ])(
    "with a `coyoteTime` of %f, a jump %i steps after the player leaves the wall: %j",
    async (coyoteTime, steps, heard) => {
      const { hero, world, jumps } = await sliding();
      hero.movement.settings.coyoteTime = coyoteTime;
      await world.advance(1);
      hero.hold.x = -1;
      await world.advance(steps - 1);
      hero.hold.jump = true;
      await world.advance(1);
      expect(jumps).toEqual(heard);
      expect(hero.movement.velocity.x).toBe(heard.length === 0 ? -240 : -300);
      // One contact gives one jump.
      hero.hold.jump = false;
      await world.advance(1);
      hero.hold.jump = true;
      await world.advance(1);
      expect(jumps).toEqual(heard);
    },
  );

  it.each([300, 0])("with a `push` of %i, one contact gives one jump", async (push) => {
    const { hero, world, jumps } = await sliding({ push });
    // The player lets go: the hero falls beside the wall, and a jump still leaves it.
    hero.hold.x = 0;
    await world.advance(2);
    for (const _press of [1, 2]) {
      hero.hold.jump = true;
      await world.advance(1);
      hero.hold.jump = false;
      await world.advance(1);
    }
    expect(jumps).toEqual(["air"]);
  });

  /** A hero with the slide, and a game that acts on it at one place of the step. */
  const meddled = async (where: string) => {
    let act = (_movement: PlatformerMovement): void => undefined;
    const game = await stage(
      (movement) => {
        const meddle = (): void => act(movement);
        if (where === "between the two calls") onUpdate(meddle);
        if (where === "in a rule") movement.takeOver(() => (meddle(), false));
        const slide = useWallSlide(movement);
        if (where === "after the slide") onUpdate(meddle);
        return slide;
      },
      { x: AT_WALL - 5 },
    );
    await wall(game);
    return { ...game, meddle: (next: typeof act) => void (act = next) };
  };
  const PLACES = ["between the two calls", "after the slide", "in a rule"];

  it.each(PLACES)("slides in a game that limits the fall, %s", async (where) => {
    const { hero, move, world, meddle } = await meddled(where);
    meddle(({ velocity, launch }) => velocity.y > 400 && launch({ y: 400 }));
    await world.advance(30);
    hero.hold.x = 1;
    await world.advance(5);
    expect([move.active, hero.movement.velocity.y]).toEqual([true, 80]);
  });

  it.each(
    PLACES.flatMap((where) => [
      ["a hit", where, 1, { x: -500, y: -275 }] as const,
      ["a teleport", where, 0, { x: 0, y: 25 }] as const,
    ]),
  )("%s %s leaves the jump of the wall there", async (what, where, x, velocity) => {
    const { hero, world, jumps, meddle } = await meddled(where);
    hero.hold.x = 1;
    await world.advance(20);
    hero.hold.x = x;
    await world.advance(1);
    let done = false;
    meddle((movement) => {
      if (!done && what === "a hit") movement.launch({ x: -500, y: -300 });
      if (!done && what === "a teleport") movement.teleport(-500, 0);
      done = true;
    });
    await world.advance(1);
    hero.hold.jump = true;
    await world.advance(1);
    expect([jumps, hero.movement.velocity.x]).toEqual([[], velocity.x]);
  });

  it("a landing leaves the jump of the wall behind", async () => {
    const game = await slider({ speed: 600 });
    const { hero, world, jumps } = game;
    await wall(game);
    hero.movement.teleport(AT_WALL - 5, FLOOR - 80);
    hero.hold.x = 1;
    await untilGrounded(game);
    hero.hold.x = -1;
    hero.hold.jump = true;
    await world.advance(1);
    hero.hold.jump = false;
    await world.advance(1);
    hero.hold.jump = true;
    await world.advance(1);
    expect(jumps).toEqual(["ground"]);
  });

  it("a launch that throws the hero at a wall ends on it, and the player steers", async () => {
    const game = await slider();
    await wall(game);
    game.hero.movement.launch({ x: 700, y: 0 });
    game.hero.hold.x = 1;
    await game.world.advance(5);
    expect([game.move.active, game.hero.movement.velocity.x]).toEqual([true, 240]);
  });

  it("a stick that never rests still holds the hero on the wall", async () => {
    const { hero, move, world } = await sliding();
    const seen: boolean[] = [];
    for (const x of [0.8, 0.9, 0.7, 0.95]) {
      hero.hold.x = x;
      await world.advance(1);
      seen.push(move.active);
    }
    expect(seen).toEqual([true, true, true, true]);
  });

  it("a launch just after the step of the movement is not a wall", async () => {
    let wind = 0;
    const { hero, world, jumps } = await stage((movement) => {
      onUpdate(() => {
        if (wind > 0) movement.launch({ x: wind, y: 0 });
        wind = 0;
      });
      return useWallSlide(movement);
    });
    hero.hold.x = 1;
    await world.advance(10);
    wind = 700;
    await world.advance(1);
    hero.hold.jump = true;
    await world.advance(1);
    expect(jumps).toEqual([]);
    expect(hero.movement.velocity.x).toBe(700);
  });

  it("from a pool, the hero comes back with no wall, and `active` says so while it sleeps", async () => {
    const world = await openWorld();
    const wants = { x: 1, jumpPressed: false, jumpHeld: false };
    const made: [PlatformerMovement, PlatformerMove<WallSlideSettings>][] = [];
    const Hero = defineActor("test:pooled-slider", () => {
      const movement = usePlatformerMovement({ intent: () => wants });
      made.push([movement, useWallSlide(movement)]);
      useBoxCollider({ ...HERO, group: Groups.hero });
      return {};
    });
    await world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
    await world.engine.use(Hero.plugin);
    const Heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(Heroes.plugin);
    const pool = world.engine.run(() => useActorPool(Heroes));
    const id = pool.acquire({ at: [AT_WALL - 5, 0] });
    const [[movement, move] = []] = made;
    await world.advance(20);
    expect(move?.active).toBe(true);
    if (id !== null) pool.release(id);
    await world.advance(1);
    expect(move?.active).toBe(false);
    pool.acquire({ at: [-500, 0] });
    wants.jumpPressed = true;
    await world.advance(1);
    expect(movement?.velocity).toEqual({ x: 240, y: 25 });
  });

  it("in a pause, the hero still slides", async () => {
    const { hero, world, move } = await sliding();
    world.engine.timeScale = 0;
    await world.advance(5);
    expect(move.active).toBe(true);
    world.engine.timeScale = 1;
    hero.hold.jump = true;
    await world.advance(1);
    expect(hero.movement.velocity).toEqual({ x: -300, y: -600 });
  });

  it("a press just before the wall jumps from it", async () => {
    const game = await slider();
    await wall(game);
    game.hero.movement.teleport(AT_WALL - 12, 0);
    await game.world.advance(10);
    game.hero.hold.x = 1;
    game.hero.hold.jump = true;
    await game.world.advance(8);
    expect(game.jumps).toEqual(["air"]);
    expect(game.hero.movement.velocity.x).toBe(-300);
  });
});

describe("the double jump and the wall slide on one hero", () => {
  it.each(["slide first", "double jump first"])(
    "%s: the wall gives its jump, and the double jump is still there",
    async (order) => {
      const game = await stage(
        (movement) => {
          if (order === "slide first") useWallSlide(movement);
          useDoubleJump(movement);
          if (order !== "slide first") useWallSlide(movement);
          return true;
        },
        { x: AT_WALL - 5 },
      );
      await game.world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
      game.hero.hold.x = 1;
      await game.world.advance(20);
      await press(game);
      expect(game.hero.movement.velocity.x).toBe(-300);
      expect(game.jumps).toEqual(["air"]);
      await press(game);
      expect(game.hero.movement.velocity.x).toBe(240);
      expect(game.jumps).toEqual(["air", "air"]);
    },
  );

  /** A hero that just jumped from a wall, and still has its double jump. */
  async function fromWall(settings: { push?: number; jumpBuffer?: number }) {
    const { push = 300, ...motion } = settings;
    const game = await stage(
      (movement) => {
        useDoubleJump(movement);
        return useWallSlide(movement, { push });
      },
      { x: AT_WALL - 5, ...motion },
    );
    await game.world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
    game.hero.hold.x = 1;
    await game.world.advance(20);
    game.hero.hold.jump = true;
    await game.world.advance(1);
    game.hero.hold.jump = false;
    expect(game.jumps).toEqual(["air"]);
    return game;
  }

  it("a double jump just after the wall is still cut by a release, at the speed of the run", async () => {
    const { hero, world, jumps } = await fromWall({ push: 240 });
    hero.hold.x = -1;
    await world.advance(6);
    hero.hold.jump = true;
    await world.advance(2);
    expect(jumps).toEqual(["air", "air"]);
    hero.hold.jump = false;
    await world.advance(1);
    expect(hero.movement.velocity.y).toBe(-275);
  });

  it("no press is lost at the step that gives the hero back, with no `jumpBuffer`", async () => {
    const { hero, world, jumps } = await fromWall({ jumpBuffer: 0 });
    await world.advance(8);
    expect(hero.movement.velocity.x).toBe(-300);
    hero.hold.jump = true;
    await world.advance(1);
    expect(jumps).toEqual(["air", "air"]);
    await world.advance(1);
    expect(hero.movement.velocity.x).toBe(240);
  });
});
