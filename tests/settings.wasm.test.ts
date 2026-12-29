// The settings of a game, on the real WASM of physics2d: who gives them, and who wins.
import { defineScene } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, PlatformerPlugin, usePlatformerLevel } from "../src/index.js";
import type { PlatformerMotionSettings } from "../src/index.js";
import { defineWorld, useWorldLevel } from "../src/world.js";
import type { DoorProps } from "../src/world.js";
import { spawnHero } from "./support/hero.js";
import { levelActors, recorder } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

type Settings = Partial<PlatformerMotionSettings>;
const KIT = {
  run: 240,
  jump: 600,
  gravity: 1500,
  coyoteTime: 0.1,
  jumpBuffer: 0.1,
  shortJump: 0.5,
};

/** A game with these settings, and a hero on the ground that has its own. */
async function stage(game?: Settings, own?: Settings) {
  const world = await openWorld();
  if (game) await world.engine.use(PlatformerPlugin(game));
  await world.block({ x: 0, y: 320, w: 2000, h: 40, group: Groups.ground });
  const hero = await spawnHero(world, 0, 279, own);
  await world.advance(5);
  return { world, hero };
}

/** How high the hero goes, in world units. */
async function height(game?: Settings, own?: Settings): Promise<number> {
  const { world, hero } = await stage(game, own);
  const from = world.at(hero.id).y;
  let top = from;
  hero.hold.jump = true;
  for (let i = 0; i < 200; i += 1) {
    await world.advance(1);
    top = Math.min(top, world.at(hero.id).y);
  }
  return from - top;
}

describe("the settings of a game", () => {
  it("the gravity changes the jump: 500 goes three times as high as 1500", async () => {
    const [low, high] = [await height({ gravity: 1500 }), await height({ gravity: 500 })];
    expect(high / low).toBeCloseTo(3, 0);
    expect(low).toBeGreaterThan(100);
  });

  it("each one reaches the hero, 0 too", async () => {
    const all = { run: 1, jump: 2, gravity: 0, coyoteTime: 4, jumpBuffer: 0, shortJump: 0 };
    expect((await stage(all)).hero.movement.settings).toEqual(all);
  });

  it("the ones that nobody gives are the ones of the kit, with no plugin too", async () => {
    const heroes = [await stage(), await stage({}), await stage({ run: 300 }, { jump: 700 })];
    expect(heroes.map(({ hero }) => hero.movement.settings)).toEqual([
      KIT,
      KIT,
      { ...KIT, run: 300, jump: 700 },
    ]);
  });

  it("a hero that has its own wins, and `undefined` is not one", async () => {
    /** As a hero with no strict types gives them. */
    const own = Object.assign<Settings, object>({ gravity: 900 }, { run: undefined });
    const { hero } = await stage({ gravity: 500, run: 300 }, own);
    expect(hero.movement.settings).toEqual({ ...KIT, gravity: 900, run: 300 });
  });

  it("a hero that changes its settings changes no other one", async () => {
    const { world, hero } = await stage({ run: 300 });
    hero.movement.settings.run = 900;
    expect((await spawnHero(world, 100, 279)).movement.settings.run).toBe(300);
  });

  it("a wrong one stops the game, and the error names it", async () => {
    const { engine } = await openWorld();
    // As `plugins` of `gwen.config.ts` gives them: nothing checks their types.
    const wrong = Object.assign<Settings, object>({ jump: 700 }, { gravty: 900, run: "fast" });
    const error = await engine.use(PlatformerPlugin(wrong)).catch((reason: unknown) => reason);
    expect(String(error)).toMatch(/gravty.*run, jump, gravity, coyoteTime, jumpBuffer, shortJump/s);
    expect(String(error)).toMatch(/run.*a finite number.*"fast"/s);
    expect(String(error)).not.toContain("700");
  });

  it("each game has its own", async () => {
    const [one, two] = [await stage({ run: 300 }), await stage({ run: 100 })];
    const next = await spawnHero(one.world, 100, 279);
    expect([next, two.hero].map(({ movement }) => movement.settings.run)).toEqual([300, 100]);
  });

  it("the kit, the game, the world, the level, then the hero: the last one wins", async () => {
    const world = await openWorld();
    await world.engine.use(PlatformerPlugin({ run: 1, jump: 1, gravity: 1, coyoteTime: 1 }));
    const { movements, hero, block } = levelActors();
    const cast = { hero: hero.actor, block: block.actor, door: recorder<DoorProps>("door").actor };
    const cave = {
      hero: { at: [0, 0], coyoteTime: 4 },
      blocks: [],
      run: 3,
      coyoteTime: 3,
    };
    const levels = { cave };
    const all = defineWorld({ start: "cave", levels, doors: [], jump: 2, run: 2, coyoteTime: 2 });
    const Level = defineScene("Level", (self) => void useWorldLevel(all, self, cast));
    await startScenes(world.engine, (registry) => registry.register(Level), "Level");
    const wins = { ...KIT, gravity: 1, jump: 2, run: 3, coyoteTime: 4 };
    expect(movements.map(({ settings }) => settings)).toEqual([wins]);
  });

  it("a level with no world takes them too", async () => {
    const world = await openWorld();
    await world.engine.use(PlatformerPlugin({ run: 1, jump: 1 }));
    const { movements, hero, block } = levelActors();
    const level = { hero: { at: [0, 0] }, blocks: [], jump: 2 };
    const cast = { hero: hero.actor, block: block.actor };
    const Level = defineScene("Level", () => void usePlatformerLevel(level, cast));
    await startScenes(world.engine, (registry) => registry.register(Level), "Level");
    expect(movements[0]?.settings).toEqual({ ...KIT, run: 1, jump: 2 });
  });
});
