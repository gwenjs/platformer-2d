// @vitest-environment jsdom
// What the ready actors ask the renderer to draw, and the ready hero with real keys.
import { useActor } from "#gwen/actor";
import { defineScene, onEnter } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { InputPlugin, Keys } from "@gwenjs/input";
import { useGravity } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Block, Coin, Enemy, Platform, RespawnPoint } from "../src/actors.js";
import { createPlatformerContext } from "../src/controls.js";
import type { PlatformerLevel } from "../src/index.js";
import { Hero } from "../src/player.js";
import { enterLevel } from "./support/level.js";
import { drawn } from "./support/renderer.js";
import type { Drawn } from "./support/renderer.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(async () => {
  await closeWorlds();
  // A box that stays would be in the next test.
  expect(drawn()).toEqual([]);
});

const ACTORS = {
  hero: Hero,
  block: Block,
  platform: Platform,
  enemy: Enemy,
  coin: Coin,
  respawn: RespawnPoint,
  gravity: useGravity,
};
const LEVEL = {
  hero: { at: [0, 279] },
  blocks: [
    { at: [0, 320], w: 1000, h: 40 },
    { at: [-100, 100], w: 32, h: 16 },
    { at: [-200, 100], w: 64, h: 24, name: "exit" },
  ],
  platforms: [{ at: [300, 150], w: 120, h: 20, from: 300, to: 400, speed: 60 }],
  enemies: [{ at: [400, 280], from: 390, to: 410, speed: 20 }],
  coins: [[200, 100]],
} satisfies PlatformerLevel;

/** A level with the ready actors. `key` sends a real keyboard event. */
async function play(more: Partial<PlatformerLevel> = {}) {
  const world = await openWorld();
  const eventTarget = new EventTarget();
  await world.engine.use(
    InputPlugin({ contexts: { "platformer:controls": createPlatformerContext() }, eventTarget }),
  );
  const heard: string[] = [];
  for (const name of ["platformer:hurt", "platformer:stomp"] as const)
    world.engine.hooks.hook(name, () => void heard.push(name));
  const go = await enterLevel(world, { ...LEVEL, ...more }, ACTORS);
  await world.advance(1);
  /** The hero is made last. */
  const hero = (): Pick<Drawn, "x" | "y"> => drawn().at(-1) ?? { x: Number.NaN, y: Number.NaN };
  return {
    world,
    go,
    heard,
    hero,
    key: (type: "keydown" | "keyup", code: string) =>
      void eventTarget.dispatchEvent(new KeyboardEvent(type, { code })),
  };
}
const size = ({ x, y, look: { w, h } }: Drawn) => [Math.round(x), Math.round(y), w, h];

describe("a level with no look", () => {
  it("draws each actor as a box of its size, at its place, and the hero in front", async () => {
    await play();
    expect(drawn().map(size)).toEqual([
      [0, 320, 1000, 40],
      [-100, 100, 32, 16],
      [-200, 100, 64, 24],
      [300, 150, 120, 20],
      [200, 100, 30, 30],
      [400, 280, 40, 40],
      [0, 279, 20, 40],
    ]);
    // An actor for each box: a look never has to know where its block is in the wall.
    expect(new Set(drawn().map(({ id }) => id)).size).toBe(7);
  });

  it("has one colour for each kind of actor, and round coins", async () => {
    await play();
    const looks = drawn().map(({ look }) => look);
    const colors = looks.map(({ color }) => color);
    expect(new Set(colors).size).toBe(5);
    expect(new Set(colors.slice(0, 3)).size).toBe(1);
    const round = drawn().filter(({ look }) => look.round);
    expect(round.map(size)).toEqual([[200, 100, 30, 30]]);
    // The place among the others is the order of the level.
    expect(looks.every(({ order = 0 }) => order === 0)).toBe(true);
  });

  it("moves the box of an actor that moves", async () => {
    const { world } = await play();
    const platform = (): number => drawn()[3]?.x ?? Number.NaN;
    const from = platform();
    await world.advance(30);
    expect(platform() - from).toBeCloseTo(30, -1);
  });

  it("draws nothing any more once its scene is left, and draws it again when it is back", async () => {
    const { world, go } = await play();
    const before = drawn().map(size);
    expect(before).toHaveLength(7);
    await go("Other");
    await world.advance(1);
    expect(drawn()).toEqual([]);
    await go("Level");
    await world.advance(1);
    expect(drawn().map(size)).toEqual(before);
  });

  it("the boxes of a block leave with it, and the ones of another block stay", async () => {
    const world = await openWorld();
    const box = { offsetX: 0, offsetY: 0, w: 10, h: 10 };
    let leave = (): void => undefined;
    const Level = defineScene("Level", () => {
      const blocks = useActor(Block);
      onEnter(() => {
        const wall = blocks.spawn({ boxes: [box, { ...box, offsetX: 50 }] }, { at: [100, 0] });
        blocks.spawn({ boxes: [box] }, { at: [300, 0] });
        leave = () => blocks.despawn(wall);
      });
    });
    await startScenes(world.engine, (registry) => registry.register(Level), "Level");
    await world.advance(1);
    expect(drawn().map(({ x }) => x)).toEqual([100, 150, 300]);
    leave();
    await world.advance(1);
    expect(drawn().map(({ x }) => x)).toEqual([300]);
  });
});

describe("the ready hero", () => {
  it("runs and jumps with the keys of the kit", async () => {
    const { world, hero, key } = await play();
    key("keydown", Keys.ArrowRight);
    await world.advance(30);
    expect(hero().x).toBeCloseTo(120, -1);
    key("keydown", Keys.Space);
    await world.advance(20);
    expect(hero().y).toBeLessThan(200);
  });

  it("has the settings of its level", async () => {
    const { world, hero, key } = await play({ hero: { at: [0, 279], run: 60 } });
    key("keydown", Keys.ArrowRight);
    await world.advance(31);
    expect(hero().x).toBeCloseTo(30, -0.5);
  });

  it("goes back to the respawn point that it touched when an enemy hurts it", async () => {
    const { world, hero, key, heard } = await play({ respawns: [{ at: [150, 279] }] });
    key("keydown", Keys.ArrowRight);
    for (let i = 0; i < 200 && heard.length === 0; i += 1) await world.advance(1);
    expect(heard).toEqual(["platformer:hurt"]);
    await world.advance(1);
    expect(Math.abs(hero().x - 150)).toBeLessThan(10);
  });

  it("goes back to its start when an enemy hurts it, and kills one that it lands on", async () => {
    const { world, hero, key, heard } = await play();
    key("keydown", Keys.ArrowRight);
    for (let i = 0; i < 200 && heard.length === 0; i += 1) await world.advance(1);
    expect(heard).toEqual(["platformer:hurt"]);
    await world.advance(1);
    expect(Math.abs(hero().x)).toBeLessThan(10);

    // From 220 units before the enemy, a jump comes down on it.
    for (let i = 0; i < 200 && hero().x < 215; i += 1) await world.advance(1);
    key("keydown", Keys.Space);
    for (let i = 0; i < 100 && heard.length === 1; i += 1) await world.advance(1);
    expect(heard).toEqual(["platformer:hurt", "platformer:stomp"]);
    expect(drawn()).toHaveLength(6);
  });
});
