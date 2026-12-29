// A level that is saved while the game runs, on the real WASM of physics2d.
import { useHook } from "#gwen/core";
import { defineScene } from "#gwen/scene";
import type { SceneFactory } from "#gwen/scene";
import { hotReplaceScene, startScenes } from "@gwenjs/core/testing";
import { GwenError } from "@gwenjs/schema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Coin } from "../src/actors.js";
import type { PlatformerLevel } from "../src/index.js";
import { Groups, usePlatformerLevel, useScore } from "../src/index.js";
import { HERO } from "./support/hero.js";
import { levelActors } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(async () => {
  vi.restoreAllMocks();
  await closeWorlds();
});

const FLOOR = 300;
const REST = FLOOR - HERO.h / 2;
const ground = { at: [0, FLOOR + 20], w: 4000, h: 40 };
const level = {
  hero: { at: [0, REST] },
  blocks: [ground, { at: [900, 100], w: 40, h: 40, name: "moved" }],
} satisfies PlatformerLevel;
type Data = Pick<PlatformerLevel, "hero" | "blocks" | "coins">;
/** The level with one more block. */
const withBlock = (x: number, y: number, w: number, h: number): Data => ({
  ...level,
  blocks: [...level.blocks, { at: [x, y], w, h }],
});

/** A game on its first level, and what a save of the file does. */
async function play(first: Data = level) {
  const world = await openWorld();
  const { hold, movements, hero, block } = levelActors();
  const scores: { points: number }[] = [];
  const reloads: unknown[] = [];
  const scene = (name: string, data: Data): SceneFactory =>
    defineScene(name, () => {
      scores.push(useScore({ coin: 10 }));
      useHook("platformer:reload", (id) => void reloads.push(id));
      usePlatformerLevel(data, { hero: hero.actor, block: block.actor, coin: Coin });
    });
  let shown = scene("Level", first);
  let hidden = scene("Hidden", first);
  await startScenes(
    world.engine,
    (registry) => [shown, hidden].forEach((one) => registry.register(one)),
    "Level",
  );
  const last = <Thing>(things: readonly Thing[]): Thing => things.at(-1) ?? expect.fail("nothing");
  return {
    world,
    hold,
    hero,
    block,
    reloads,
    movement: () => last(movements),
    points: () => last(scores).points,
    /** The place of the hero of now. */
    at: () => world.at(last(hero.made).id),
    async save(next: Data) {
      const edited = scene("Level", next);
      await hotReplaceScene(shown, edited);
      shown = edited;
    },
    async saveHidden(next: Data) {
      const edited = scene("Hidden", next);
      await hotReplaceScene(hidden, edited);
      hidden = edited;
    },
    go: (name: string) => world.engine.inject("scenes").replace(name),
  };
}

describe("a level that is saved while the game runs", () => {
  it("moves its block, and keeps the hero at its place with its speed", async () => {
    const game = await play();
    game.hold.x = 1;
    await game.world.advance(150);
    game.hold.jump = true;
    await game.world.advance(6);
    const before = { ...game.at(), speed: { ...game.movement().velocity } };
    expect(before.x).toBeGreaterThan(550);
    expect(before.speed.y).toBeLessThan(-300);

    await game.save({ ...level, blocks: [ground, { at: [700, 40], w: 40, h: 40, name: "moved" }] });

    expect(game.block.made.at(-1)?.at).toEqual([700, 40]);
    expect(game.at()).toEqual({ x: before.x, y: before.y });
    expect(game.movement().velocity).toEqual(before.speed);
    // It still rises: the first step does not take a speed for a ceiling.
    await game.world.advance(1);
    expect(game.movement().velocity.x).toBe(before.speed.x);
    expect(game.movement().velocity.y).toBeCloseTo(before.speed.y + 1500 / 60, 3);
    await game.world.advance(1);
    expect(game.at().y).toBeLessThan(before.y);
    // Its start is the one of the file, and not the place where the save made it.
    game.movement().respawn();
    await game.world.advance(1);
    expect(Math.abs(game.at().x)).toBeLessThan(10);
  });

  it("counts from 0 again with all the coins: none is counted twice", async () => {
    const game = await play({ ...level, coins: [[100, REST]] });
    game.hold.x = 1;
    await game.world.advance(60);
    expect(game.points()).toBe(10);
    await game.save({
      ...level,
      coins: [
        [100, REST],
        [400, REST],
      ],
    });
    expect(game.points()).toBe(0);
    await game.world.advance(60);
    expect(game.points()).toBe(10);
    game.hold.x = -1;
    await game.world.advance(120);
    expect(game.points()).toBe(20);
  });

  it("says `platformer:reload` after a save only, with the new hero", async () => {
    const game = await play();
    await game.go("Hidden");
    await game.go("Level");
    expect(game.reloads).toEqual([]);
    for (let i = 0; i < 2; i += 1) {
      await game.save(level);
      await game.world.advance(2);
    }
    expect(game.reloads).toEqual(game.hero.made.slice(-2).map(({ id }) => id));
    expect(game.hero.made).toHaveLength(5);
  });

  it("starts the hero at its start on a new visit", async () => {
    const game = await play();
    game.hold.x = 1;
    await game.world.advance(30);
    await game.save(level);
    expect(game.at().x).toBeGreaterThan(50);
    await game.go("Hidden");
    await game.go("Level");
    expect(game.at()).toEqual({ x: 0, y: REST });
  });

  it("not on the screen, leaves the hero and the score of the one that is", async () => {
    const game = await play({ ...level, coins: [[100, REST]] });
    game.hold.x = 1;
    await game.world.advance(60);
    const before = game.at();
    await game.saveHidden(withBlock(before.x, before.y, 100, 100));
    expect(game.at()).toEqual(before);
    expect(game.points()).toBe(10);
    // It is a first visit then, and not the end of a save.
    await game.go("Hidden");
    expect(game.block.made.flatMap(({ props }) => props.boxes)).toContainEqual(
      expect.objectContaining({ offsetX: before.x, w: 100, h: 100 }),
    );
    expect(game.at()).toEqual({ x: 0, y: REST });
    expect(game.reloads).toEqual([]);
  });

  it("with a mistake, waits for the next good save, with the hero where it was", async () => {
    const game = await play({ ...level, coins: [[100, REST]] });
    const errors: unknown[] = [];
    game.world.engine.hooks.hook("scene:error", ({ error }) => void errors.push(error));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    game.hold.x = 1;
    await game.world.advance(60);
    const before = game.at();
    await game.save(withBlock(900, 0, 40, 0));
    const [error] = errors;
    expect(error instanceof GwenError ? error.message : error).toContain(
      "level.blocks.2.h is 0. Give a finite number above 0.",
    );
    await game.world.advance(10);
    await game.save({ ...level, coins: [[100, REST]] });
    expect(errors).toHaveLength(1);
    expect(game.at()).toEqual(before);
    expect(game.points()).toBe(0);
  });

  it("starts again a hero that was no more there, at its start", async () => {
    const game = await play();
    game.hold.x = 1;
    await game.world.advance(60);
    // This save keeps a place. The next one must not use it again.
    await game.save(level);
    expect(game.at().x).toBeGreaterThan(200);
    game.world.engine.destroyEntity(game.hero.made.at(-1)?.id ?? expect.fail("no hero"));
    await game.world.advance(1);
    await game.save(level);
    expect(game.at()).toEqual({ x: 0, y: REST });
  });
});

describe("a scene with two levels", () => {
  it("gives each hero back its own place", async () => {
    const world = await openWorld();
    const { hold, hero, block } = levelActors();
    const far = { ...level, hero: { at: [1000, REST] } };
    const scene = () =>
      defineScene("Level", () => {
        for (const one of [level, far])
          usePlatformerLevel(one, { hero: hero.actor, block: block.actor });
      });
    const first = scene();
    await startScenes(world.engine, (registry) => registry.register(first), "Level");
    const places = () => hero.made.slice(-2).map(({ id }) => world.at(id).x);
    hold.x = 1;
    await world.advance(30);
    const before = places();
    expect(before[0]).toBeGreaterThan(50);
    expect(before[1]).toBeGreaterThan(1050);
    await hotReplaceScene(first, scene());
    expect(hero.made).toHaveLength(4);
    expect(places()).toEqual(before);
  });
});

describe("a hero that a save puts inside a block", () => {
  /** Saves while the hero runs, at x = 240, and gives where it is, how fast, and what was said. */
  async function buried(next: (x: number) => Data) {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const game = await play();
    game.hold.x = 1;
    await game.world.advance(61);
    game.hold.x = 0;
    const { x } = game.at();
    await game.save(next(x));
    const at = game.at();
    const speed = { ...game.movement().velocity };
    await game.world.advance(30);
    const said = warn.mock.calls.flat().map(String).join("\n");
    return { x, at, speed, later: game.at(), said };
  }

  it.each([
    ["above it", (x: number) => [x, FLOOR - 15, 200, 30], (x: number) => [x, FLOOR - 30 - 20]],
    ["to its left", (x: number) => [x + 90, 200, 200, 400], (x: number) => [x - 20, REST]],
    ["to its right", (x: number) => [x - 95, 200, 200, 400], (x: number) => [x + 15, REST]],
  ])("goes to the nearest free place, %s", async (_where, block, free) => {
    const { x, at, speed, later, said } = await buried((from) => {
      const [bx = 0, by = 0, w = 0, h = 0] = block(from);
      return withBlock(bx, by, w, h);
    });
    const [wantedX = 0, wantedY = 0] = free(x);
    expect(at.x).toBeCloseTo(wantedX, 1);
    expect(at.y).toBeCloseTo(wantedY, 0);
    // Its speed would take it away. It is free there, and it stands.
    expect(speed).toEqual({ x: 0, y: 0 });
    expect(later.x).toBeCloseTo(wantedX, 0);
    expect(later.y).toBeCloseTo(wantedY, 0);
    expect(said).toContain("The save put the hero inside level.blocks.2.");
    expect(said).toContain("the nearest free place");
  });

  it("goes to its start when it is nearer than any free place", async () => {
    // Solid all around, with a lid on the top, where the start is not.
    const { at, said } = await buried(() => ({
      hero: { at: [0, -2000 - HERO.h / 2] },
      blocks: [
        { at: [0, 0], w: 4000, h: 4000 },
        { at: [1050, -2020], w: 1900, h: 40 },
      ],
    }));
    expect(at).toEqual({ x: 0, y: -2000 - HERO.h / 2 });
    expect(said).toContain("back at its start");
  });

  it("says nothing of a hero that only touches one", async () => {
    const { x, at, speed, said } = await buried((from) => withBlock(from + 30, REST, 40, 40));
    expect(at).toEqual({ x, y: expect.closeTo(REST, 0) });
    expect(speed.x).toBe(240);
    expect(said).not.toContain("hero inside");
  });
});

describe("a hero under its level", () => {
  /** Runs the hero out of a short level, and saves. `under` adds what the game has below. */
  async function out(under: (world: World) => Promise<unknown> = async () => undefined) {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const game = await play({ ...level, blocks: [{ ...ground, w: 100 }] });
    await under(game.world);
    game.hold.x = 1;
    await game.world.advance(120);
    game.hold.x = 0;
    await game.world.advance(2);
    const before = game.at();
    expect(before.y).toBeGreaterThan(FLOOR + 100);
    await game.save({ ...level, blocks: [{ ...ground, w: 120 }] });
    return { game, before, said: warn.mock.calls.flat().map(String).join("\n") };
  }

  it("that falls goes back to its start with no speed, and the console says so", async () => {
    const { game, said } = await out();
    expect(game.at()).toEqual({ x: 0, y: REST });
    expect(game.movement().velocity).toEqual({ x: 0, y: 0 });
    expect(said).toContain("The hero fell under the level");
  });

  it("that stands on a floor of the game keeps its place", async () => {
    const { game, before, said } = await out((world) =>
      world.block({ x: 0, y: 700, w: 4000, h: 40, group: Groups.ground }),
    );
    expect(before.y).toBeCloseTo(680 - HERO.h / 2, 0);
    expect(game.at()).toEqual(before);
    expect(said).not.toContain("The hero fell");
  });
});
