// A hero that falls out of its level, on the real WASM of physics2d: with one level, and in a world.
import { defineScene } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, useFallLimit } from "../src/index.js";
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
  type Fall = Pick<WorldLevel, "fall">;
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
    ["the world", world({ fall: false })],
    ["the level", world({}, { fall: false })],
  ])("it falls for ever with `fall: false` in %s", async (_where, given) => {
    const { world, now } = await playWorld(given);
    expect((await fall(world, () => now()[2])).heard).toEqual([]);
    expect(now()[2]).toBeGreaterThan(1000);
  });
});
