// A hero that falls out of its level, on the real WASM of physics2d: with one level, and in a world.
import { defineScene, deny } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Groups, useFallLimit, useRespawnPoint } from "../src/index.js";
import type { PlatformerLevel } from "../src/index.js";
import { defineWorld } from "../src/world.js";
import type { WorldLevel } from "../src/world.js";
import { HERO } from "./support/hero.js";
import { enterLevel, levelActors } from "./support/level.js";
import { levels, play as playWorld } from "./support/levels.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;
/** The bottom of the level is at 340, and the hero starts beside the floor. */
const LEVEL = {
  hero: { at: [-100, STANDING] },
  blocks: [{ at: [300, FLOOR + 20], w: 400, h: 40 }],
} satisfies PlatformerLevel;

/** Runs until the hero is back. Gives the events, and how low it was at the one of its fall. */
async function fall(world: World, y: () => number, frames = 200) {
  const heard: string[] = [];
  let low = Number.NaN;
  const { hooks } = world.engine;
  const stops = [
    hooks.hook("platformer:fall", () => {
      heard.push("fall");
      low = y();
    }),
    hooks.hook("platformer:respawn", () => void heard.push("respawn")),
  ];
  for (let i = 0; i < frames && !heard.includes("respawn"); i += 1) await world.advance(1);
  for (const stop of stops) stop();
  return { heard, low };
}
/** The hero falls at less than 25 units for each step. */
const near = (limit: number, low: number) => low > limit && low < limit + 25;

describe("useFallLimit, with one level", () => {
  async function play(margin?: number) {
    const world = await openWorld();
    const { hero, block } = levelActors();
    await enterLevel(
      world,
      LEVEL,
      { hero: hero.actor, block: block.actor },
      { after: (placed) => useFallLimit(placed, margin) },
    );
    const [made] = hero.made;
    if (made === undefined) throw new Error("no hero");
    return { world, y: () => world.at(made.id).y, id: made.id };
  }

  it.each([
    [undefined, 540],
    [50, 390],
    [0, 340],
  ])("with a margin of %s, the hero comes back from %s", async (margin, limit) => {
    const { world, y } = await play(margin);
    for (let turn = 0; turn < 2; turn += 1) {
      const { heard, low } = await fall(world, y);
      expect(heard).toEqual(["fall", "respawn"]);
      expect([low, near(limit, low)]).toEqual([low, true]);
      await world.advance(1);
      expect(y() - STANDING).toBeLessThan(5);
    }
  });

  it.each([
    [-100, 1, "The margin of `useFallLimit` is -100. Give 0 or more world units."],
    [Number.NaN, 0, "The margin of `useFallLimit` is NaN. Give 0 or more world units."],
    [0, 1, "The hero comes back at [-100, 355], under the limit of its level: 340."],
  ])("with a margin of %s that loses the hero, says it in dev", async (margin, falls, line) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { world, y } = await play(margin);
    if (margin === 0) await world.spawn(-100, 355, () => useRespawnPoint({ w: 40, h: 20 }));
    const { heard } = await fall(world, y, 100);
    expect(heard).toHaveLength(falls * 2);
    await world.advance(60);
    expect(warn.mock.calls.flat().map(String)).toContainEqual(expect.stringContaining(line));
  });

  it("says nothing of a hero that is no more there", async () => {
    const { world, y, id } = await play();
    const problems: unknown[] = [];
    world.engine.hooks.hook("engine:error", (problem) => void problems.push(problem));
    await world.advance(5);
    world.engine.destroyEntity(id);
    expect((await fall(world, y, 100)).heard).toEqual([]);
    expect(problems).toEqual([]);
  });
});

it("a hero that the game moves itself: one event for each fall, and the game answers", async () => {
  const world = await openWorld();
  let body: ReturnType<typeof useKinematicBody> | undefined;
  const id = await world.spawn(0, 0, () => {
    body = useKinematicBody();
    useBoxCollider({ ...HERO, group: Groups.hero });
  });
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  const Level = defineScene("Level", () => useFallLimit({ hero: { entityId: id }, bounds }, 10));
  await startScenes(world.engine, (registry) => registry.register(Level), "Level");
  const heard: bigint[] = [];
  world.engine.hooks.hook("platformer:fall", (hero) => void heard.push(hero));
  const goTo = async (y: number) => {
    body?.moveTo(0, y);
    await world.advance(5);
    return heard.length;
  };
  expect([await goTo(110), await goTo(120), await goTo(200)]).toEqual([0, 1, 1]);
  expect([await goTo(0), await goTo(120)]).toEqual([1, 2]);
  expect(heard).toEqual([id, id]);
});

describe("in a world", () => {
  const cave = { ...levels.cave, hero: { ...levels.cave.hero, at: [-200, 280] } };
  type Fall = Pick<WorldLevel, "fall" | "places">;
  const world = (more: Fall, level: Fall = {}) => ({
    ...defineWorld({
      start: "cave",
      levels: { ...levels, cave: { ...cave, ...level } },
      doors: [],
    }),
    ...more,
  });
  it.each([
    ["200 under its level", world({}), 540],
    ["where the world says", world({ fall: 50 }), 390],
    ["where the level says, first", world({ fall: 50 }, { fall: 100 }), 440],
    ["200 under its lowest place", world({}, { places: { deep: [-200, 400] } }), 600],
    ["from 200 again with `true`", world({ fall: false }, { fall: true }), 540],
  ])("the hero comes back %s", async (_where, given, limit) => {
    const { world, now } = await playWorld(given);
    const { heard, low } = await fall(world, () => now()[2]);
    expect(heard).toEqual(["fall", "respawn"]);
    expect([low, near(limit, low)]).toEqual([low, true]);
    await world.advance(1);
    expect(now().slice(0, 2)).toEqual(["cave", -200]);
  });

  it.each([
    // The hero goes past the middle of the last ones in the step where they open.
    [700, 60],
    [1373, 60],
    [2000, 60],
    [1000, 10],
  ])("falls to a door in a pit, %i deep and %i high, and goes through it", async (y, h) => {
    const pit = { from: "cave", at: [-200, y], h, to: "forest", place: "gate" } as const;
    const game = await playWorld({ ...world({ fall: 0 }), doors: [pit] });
    // As the guide writes it.
    game.world.engine.hooks.hook("platformer:respawn", () => game.shown.at(-1)?.restart());
    expect((await fall(game.world, () => game.now()[2], 150)).heard).toEqual([]);
    expect(game.now()).toEqual(["forest", 400, 480]);
  });

  it("the hero that went through a door comes back from a fall in the next level too", async () => {
    const forest = { ...levels.forest, places: { ...levels.forest.places, edge: [-300, 480] } };
    const door = { from: "cave", at: [-200, 400], to: "forest", place: "edge" } as const;
    const given = { ...world({ fall: 50 }), levels: { ...levels, cave, forest }, doors: [door] };
    const { world: engine, now } = await playWorld(given);
    const { heard, low } = await fall(engine, () => now()[2]);
    expect(heard).toEqual(["fall", "respawn"]);
    expect([low, near(590, low)]).toEqual([low, true]);
    expect(now().slice(0, 2)).toEqual(["forest", -300]);
  });

  it("a move that is refused late: the hero that fell in the meantime comes back", async () => {
    let answer: (() => void) | undefined;
    let slow = false;
    const canEnter = () =>
      slow ? new Promise<ReturnType<typeof deny>>((done) => (answer = () => done(deny()))) : true;
    // The hero starts beside the floor: it falls again while the move waits.
    const game = await playWorld(world({}), { level: { canEnter } });
    const stop = game.world.engine.hooks.hook("platformer:respawn", () => {
      slow = true;
      game.shown.at(-1)?.restart();
    });
    expect((await fall(game.world, () => game.now()[2])).heard).toEqual(["fall", "respawn"]);
    stop();
    expect((await fall(game.world, () => game.now()[2], 90)).heard).toEqual([]);
    expect(game.now()[2]).toBeGreaterThan(540);
    answer?.();
    expect((await fall(game.world, () => game.now()[2], 20)).heard).toEqual(["fall", "respawn"]);
  });

  it.each([
    ["the world", world({ fall: false })],
    ["the level", world({}, { fall: false })],
  ])("it falls for ever with `fall: false` in %s", async (_where, given) => {
    const { world, now } = await playWorld(given);
    expect((await fall(world, () => now()[2])).heard).toEqual([]);
    expect(now()[2]).toBeGreaterThan(1000);
  });
});
