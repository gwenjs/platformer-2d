// The ladder of the kit on the real WASM of physics2d.
import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import { buildTilemapPhysicsChunks, useBoxCollider } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, useDoubleJump, useLadder, usePlatformerMovement } from "../src/index.js";
import type { LadderSettings, PlatformerMove, PlatformerMovement } from "../src/index.js";
import { HERO } from "./support/hero.js";
import { FLOOR, press, stage, untilGrounded } from "./support/stage.js";
import type { Stage } from "./support/stage.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

type Climber = Stage<PlatformerMove<LadderSettings>>;
/** A ladder from the floor, 300 high and 40 wide. */
const TOP = FLOOR - 300;
const ladder = (world: World) =>
  world.block({ x: 0, y: FLOOR - 150, w: 40, h: 300, group: Groups.ladder });

async function climber(settings = {}, place: Parameters<typeof stage>[1] = {}): Promise<Climber> {
  const game = await stage((movement) => useLadder(movement, settings), {
    y: FLOOR - 21,
    ...place,
  });
  await ladder(game.world);
  await game.world.advance(1);
  return game;
}
/** A hero that hangs in the middle of the ladder, with no key down. */
async function hanging(settings = {}): Promise<Climber> {
  const game = await climber(settings, { y: FLOOR - 150 });
  game.hero.hold.y = -1;
  await game.world.advance(5);
  game.hero.hold.y = 0;
  await game.world.advance(1);
  expect([game.move.active, { ...game.hero.movement.velocity }]).toEqual([true, { x: 0, y: 0 }]);
  return game;
}

describe("useLadder", () => {
  it("up held on a ladder: the hero climbs, and the gravity stops", async () => {
    const game = await climber();
    const { hero, move, world, jumps } = game;
    await untilGrounded(game);
    hero.hold.y = -1;
    hero.hold.jump = true; // The up arrow is a key for the jump too.
    await world.advance(1);
    const from = world.at(hero.id).y;
    await world.advance(60);
    expect(world.at(hero.id).y - from).toBeCloseTo(-120, 1);
    // Nothing held: it hangs there.
    hero.hold.y = 0;
    hero.hold.jump = false;
    await world.advance(1);
    const hung = world.at(hero.id);
    await world.advance(60);
    expect(world.at(hero.id)).toEqual(hung);
    expect([move.active, jumps]).toEqual([true, []]);
    hero.hold.y = 1;
    await world.advance(30);
    expect(world.at(hero.id).y - hung.y).toBeCloseTo(58, 1);
  });

  it("stops at the top, with its centre on the ladder, and a step to the side leaves it", async () => {
    const { hero, move, world } = await climber();
    hero.hold.y = -1;
    await world.advance(200);
    const { y } = world.at(hero.id);
    expect(y).toBeGreaterThanOrEqual(TOP);
    expect(y).toBeLessThan(TOP + 2);
    expect(move.active).toBe(true);
    hero.hold.x = 1;
    hero.hold.y = 0;
    await world.advance(5);
    expect(hero.movement.velocity).toEqual({ x: 120, y: 0 });
    await world.advance(10);
    expect(move.active).toBe(false);
    expect(hero.movement.velocity.x).toBe(240);
    expect(hero.movement.velocity.y).toBeGreaterThan(0);
  });

  it("walks onto a platform when the ladder is one hero higher", async () => {
    const { hero, world } = await climber();
    await world.block({ x: 120, y: TOP + HERO.h + 20, w: 200, h: 40, group: Groups.ground });
    hero.hold.y = -1;
    await world.advance(200);
    Object.assign(hero.hold, { x: 1, y: 0 });
    await world.advance(30);
    expect(hero.movement.grounded).toBe(true);
    expect(world.at(hero.id).y).toBeCloseTo(TOP + HERO.h / 2, 0);
  });

  it("goes down to the ground and stands on it: down does not hold it there", async () => {
    const game = await hanging();
    const { hero, move, world } = game;
    hero.hold.y = 1;
    await untilGrounded(game);
    await world.advance(2);
    hero.hold.x = 1;
    await world.advance(1);
    expect([move.active, hero.movement.velocity.x]).toEqual([false, 240]);
  });

  it("is taken in a fall, by up or down, and not in a rise nor by a run across it", async () => {
    const { hero, move, world } = await climber({}, { y: FLOOR - 250 });
    const reads: boolean[] = [];
    for (const [x, y, speed] of [
      [0, 0, 100],
      [1, 0.5, 100],
      [0, -1, -400],
      [0, -1, 100],
      [0, 1, 100],
      [-0.5, 0.5, 100],
    ] as const) {
      hero.hold.x = hero.hold.y = 0;
      hero.movement.teleport(0, FLOOR - 150);
      await world.advance(1);
      hero.movement.launch({ y: speed });
      Object.assign(hero.hold, { x, y });
      await world.advance(1);
      reads.push(move.active);
      hero.movement.teleport(300, 0);
      await world.advance(1);
    }
    expect(reads).toEqual([false, false, false, true, true, true]);
  });

  it("does nothing beside a ladder, and a tilemap of `Groups.ladder` is one", async () => {
    const { hero, move, world } = await climber({}, { x: 200, y: 0 });
    const map = { tiles: Array(80).fill(1), mapWidthTiles: 2, mapHeightTiles: 40 };
    const chunks = buildTilemapPhysicsChunks({ ...map, chunkSizeTiles: 40, tileSizePx: 40 });
    for (const chunk of chunks.chunks)
      world.engine.inject("physics2d").loadTilemapPhysicsChunk(chunk, -40, -300);
    hero.hold.y = -1;
    await world.advance(2);
    expect(move.active).toBe(false);
    hero.movement.teleport(0, 0);
    await world.advance(2);
    expect(move.active).toBe(true);
  });

  it("a jump leaves it, as high as a jump, and up still held does not take it again", async () => {
    const { hero, move, world, jumps } = await hanging();
    const from = world.at(hero.id).y;
    hero.hold.y = -1;
    await world.advance(1);
    hero.hold.jump = true;
    await world.advance(1);
    expect([jumps, { ...hero.movement.velocity }]).toEqual([["air"], { x: 0, y: -600 }]);
    let top = from;
    for (let i = 0; i < 30; i += 1) {
      await world.advance(1);
      expect(move.active).toBe(false);
      top = Math.min(top, world.at(hero.id).y);
    }
    expect(from - top).toBeCloseTo(127, 0);
    hero.hold.y = 0;
    await world.advance(1);
    hero.hold.y = -1;
    await world.advance(1);
    expect(move.active).toBe(true);
  });

  it("with no ladder under it, a hero whose speed is 0 does not jump in the air", async () => {
    const { hero, world, jumps } = await climber({}, { x: 200, y: 0 });
    hero.movement.teleport(200, 0);
    hero.hold.jump = true;
    await world.advance(1);
    expect(jumps).toEqual([]);
  });

  it("goes down past the end of a ladder that hangs in the air, and falls", async () => {
    const { hero, move, world } = await stage((movement) => useLadder(movement));
    await world.block({ x: 0, y: 0, w: 40, h: 60, group: Groups.ladder });
    hero.hold.y = 1;
    await world.advance(5);
    expect(move.active).toBe(true);
    await world.advance(20);
    expect(move.active).toBe(false);
    expect(hero.movement.velocity.y).toBeGreaterThan(120);
  });

  it.each([0, 0.5])(
    "a launch of 0 is not a hit: with a stick at %f, the hero still climbs",
    async (x) => {
      const { hero, move, world } = await hanging();
      Object.assign(hero.hold, { x, y: -1 });
      await world.advance(2);
      hero.movement.launch({ x: 0, y: 0 });
      await world.advance(1);
      expect([move.active, hero.movement.velocity.y]).toEqual([true, -120]);
    },
  );

  it("the press that takes the ladder does not jump once the hero is off it", async () => {
    const { hero, world, jumps } = await climber({ speed: 1200 });
    Object.assign(hero.hold, { y: -1, jump: true });
    await world.advance(1);
    Object.assign(hero.hold, { x: 1, y: 0, jump: false });
    await world.advance(10);
    expect(world.at(hero.id).x).toBeGreaterThan(20);
    expect(jumps).toEqual([]);
  });

  it.each<[string, { x?: number; y?: number }]>([
    ["between the two calls", { x: -300, y: -300 }],
    ["after the ladder", { x: -300, y: -300 }],
    ["after the ladder", { x: -300 }],
    ["after the ladder", { y: 300 }],
  ])("a hit %s of %j throws it, and up still held does not hold it", async (where, speed) => {
    let hit = false;
    const { hero, move, world } = await stage(
      (movement) => {
        const strike = (): void => {
          if (hit) movement.launch(speed);
          hit = false;
        };
        if (where === "between the two calls") onUpdate(strike);
        const climb = useLadder(movement);
        if (where === "after the ladder") onUpdate(strike);
        return climb;
      },
      { y: FLOOR - 150 },
    );
    await ladder(world);
    hero.hold.y = -1;
    await world.advance(5);
    expect(move.active).toBe(true);
    hit = true;
    await world.advance(3);
    expect(move.active).toBe(false);
    expect(hero.movement.velocity.x).toBe(speed.x ?? 0);
  });

  it("a hit and a press at the same step: the hit throws it, with no jump of the ladder", async () => {
    const { hero, world, jumps } = await hanging();
    hero.movement.launch({ x: -300, y: -300 });
    hero.hold.jump = true;
    await world.advance(1);
    expect([jumps, { ...hero.movement.velocity }]).toEqual([[], { x: -300, y: -300 }]);
  });

  it("an intent with no `y` falls past a ladder", async () => {
    const world = await openWorld();
    await ladder(world);
    const moves: PlatformerMove<LadderSettings>[] = [];
    await world.spawn(0, FLOOR - 150, () => {
      const intent = () => ({ x: 0, jumpPressed: false, jumpHeld: false });
      moves.push(useLadder(usePlatformerMovement({ intent })));
      useBoxCollider({ ...HERO, group: Groups.hero });
    });
    await world.advance(5);
    expect(moves.map(({ active }) => active)).toEqual([false]);
  });

  it("a ceiling stops the climb, and the hero stays on the ladder", async () => {
    const { hero, move, world } = await hanging();
    await world.block({ x: 0, y: FLOOR - 220, w: 100, h: 40, group: Groups.ground });
    hero.hold.y = -1;
    for (let i = 0; i < 60; i += 1) {
      await world.advance(1);
      expect(move.active).toBe(true);
    }
    expect(world.at(hero.id).y).toBeGreaterThan(FLOOR - 181);
  });

  it("another rule that takes a step ends it, and a teleport off the ladder too", async () => {
    const { hero, move, world } = await hanging();
    let stunned = true;
    hero.movement.takeOver(() => stunned);
    await world.advance(1);
    stunned = false;
    await world.advance(1);
    expect([move.active, hero.movement.velocity.y]).toEqual([false, 25]);
    hero.hold.y = -1;
    await world.advance(2);
    expect(move.active).toBe(true);
    hero.hold.y = 0;
    hero.movement.teleport(300, 0);
    await world.advance(1);
    expect([move.active, hero.movement.velocity.y]).toEqual([false, 25]);
  });

  it("in a pause, does not move and stays on the ladder; `speed` changes while the game runs", async () => {
    const { hero, move, world } = await hanging();
    hero.hold.y = 1;
    await world.advance(2);
    const from = world.at(hero.id);
    world.engine.timeScale = 0;
    await world.advance(5);
    expect([move.active, world.at(hero.id)]).toEqual([true, from]);
    world.engine.timeScale = 1;
    move.settings.speed = 60;
    hero.hold.x = 0.5;
    await world.advance(1);
    expect(hero.movement.velocity).toEqual({ x: 30, y: 60 });
  });

  it("from a pool, the hero does not come back on the ladder", async () => {
    const world = await openWorld();
    await ladder(world);
    const wants = { x: 0, y: -1, jumpPressed: false, jumpHeld: false };
    const made: [PlatformerMovement, PlatformerMove<LadderSettings>][] = [];
    const Hero = defineActor("test:pooled-climber", () => {
      const movement = usePlatformerMovement({ intent: () => wants });
      made.push([movement, useLadder(movement)]);
      useBoxCollider({ ...HERO, group: Groups.hero });
      return {};
    });
    await world.engine.use(Hero.plugin);
    const Heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(Heroes.plugin);
    const pool = world.engine.run(() => useActorPool(Heroes));
    const id = pool.acquire({ at: [0, FLOOR - 150] });
    const [[movement, move] = []] = made;
    await world.advance(3);
    wants.y = 0;
    await world.advance(1);
    expect(move?.active).toBe(true);
    if (id !== null) pool.release(id);
    await world.advance(1);
    expect(move?.active).toBe(false);
    pool.acquire({ at: [0, FLOOR - 150] });
    await world.advance(1);
    expect([move?.active, movement?.velocity.y]).toEqual([false, 25]);
  });

  it.each([
    [-15, "rule"],
    [-25, "ladder"],
  ])("a rule of the game at %i: the %s has the step and the jump", async (priority, first) => {
    const { hero, move, world, jumps } = await hanging();
    let asked = 0;
    let takes = false;
    hero.movement.takeOver(({ velocity }) => {
      if (takes) velocity.y = 10;
      return takes;
    }, priority);
    hero.movement.airJump(() => {
      asked += 1;
      return true;
    }, priority);
    hero.hold.jump = true;
    await world.advance(1);
    expect([jumps, asked]).toEqual([["air"], first === "rule" ? 1 : 0]);
    Object.assign(hero.hold, { jump: false });
    hero.movement.teleport(0, FLOOR - 150);
    takes = true;
    hero.hold.y = 1;
    await world.advance(1);
    expect(move.active).toBe(first === "ladder");
  });
});

it.each(["ladder first", "double jump first"])(
  "%s: the ladder gives its jump, and the double jump is still there",
  async (order) => {
    const game = await stage(
      (movement) => {
        if (order === "double jump first") useDoubleJump(movement);
        const move = useLadder(movement);
        if (order === "ladder first") useDoubleJump(movement);
        return move;
      },
      { y: FLOOR - 150 },
    );
    await ladder(game.world);
    game.hero.hold.y = -1;
    await game.world.advance(5);
    game.hero.hold.y = 0;
    await press(game);
    await press(game);
    await press(game);
    expect(game.jumps).toEqual(["air", "air"]);
  },
);

it("a jump pressed at any step of a fall onto a ladder, with up held, is heard", async () => {
  const heard: string[][] = [];
  const held: boolean[] = [];
  for (let steps = 1; steps <= 12; steps += 1) {
    const { world, hero, move, jumps } = await stage(
      (movement) => {
        useDoubleJump(movement);
        return useLadder(movement);
      },
      { y: TOP - 20 },
    );
    await ladder(world);
    hero.hold.y = -1;
    await world.advance(steps);
    held.push(move.active);
    hero.hold.jump = true;
    await world.advance(1);
    heard.push(jumps);
  }
  // The hero enters the ladder in this fall.
  expect(new Set(held)).toEqual(new Set([false, true]));
  expect(heard).toEqual(Array(12).fill(["air"]));
});
