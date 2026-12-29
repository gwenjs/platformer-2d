// What a level gives to its scene, and the settings of its hero, on the real WASM of physics2d.
import { onEnter } from "#gwen/scene";
import { useGravity } from "@gwenjs/physics2d";
import { GwenError } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import type { EnemyProps, PlacedLevel, PlatformerLevel, PlatformProps } from "../src/index.js";
import { RespawnPoint } from "../src/actors.js";
import { createPlatformerMotion } from "../src/index.js";
import { HERO } from "./support/hero.js";
import { enterLevel, levelActors, plain, recorder } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const floor = { at: [0, FLOOR + 20], w: 4000, h: 40 };
const standing = { at: [0, FLOOR - HERO.h / 2] };

/** Enters a level with actors for all of its lists. */
async function start(level: PlatformerLevel, after?: (placed: PlacedLevel) => void) {
  const world = await openWorld();
  const { hold, movements, hero, block } = levelActors();
  const platform = recorder<PlatformProps>("platform").actor;
  const enemy = recorder<EnemyProps>("enemy").actor;
  const own = { hero: hero.actor, block: block.actor, gravity: useGravity };
  const coin = plain("coin");
  const cast = { ...own, platform, enemy, coin: coin.actor, respawn: RespawnPoint };
  const given: PlacedLevel[] = [];
  const go = await enterLevel(world, level, cast, {
    after: (placed) => {
      given.push(placed);
      after?.(placed);
    },
  });
  const [placed] = given;
  const [movement] = movements;
  if (placed === undefined || movement === undefined) throw new Error("the level did not start");
  return { world, hold, movement, hero, coin, placed, given, go };
}

describe("the settings of a level", () => {
  /** How high a full jump goes. */
  async function jump(level: Omit<PlatformerLevel, "hero" | "blocks">, own = {}): Promise<number> {
    const { world, hold, placed } = await start({
      ...level,
      hero: { ...standing, ...own },
      blocks: [floor],
    });
    await world.advance(5);
    const from = world.at(placed.hero.entityId).y;
    hold.jump = true;
    let top = from;
    for (let i = 0; i < 180; i += 1) {
      await world.advance(1);
      top = Math.min(top, world.at(placed.hero.entityId).y);
    }
    return from - top;
  }

  it("`gravity: 400` in a level: its hero jumps higher than in the others", async () => {
    const { jump: speed, gravity } = createPlatformerMotion().settings;
    const height = (pull: number) => speed ** 2 / (2 * pull);
    const [others, light] = [await jump({}), await jump({ gravity: 400 })];
    expect(others / height(gravity)).toBeCloseTo(1, 1);
    expect(light / height(400)).toBeCloseTo(1, 1);
    expect(light).toBeGreaterThan(others * 1.5);
  });

  it("are read from the kit, then the level, then the hero: the last wins", async () => {
    const kit = createPlatformerMotion().settings;
    const level = { blocks: [floor], gravity: 400, run: 111, coyoteTime: 0 };
    const { movement } = await start({ ...level, hero: { ...standing, run: 222, jump: 333 } });
    expect(movement.settings).toEqual({ ...kit, gravity: 400, run: 222, coyoteTime: 0, jump: 333 });
    // In a real jump: the gravity of the hero is over the one of the level.
    expect(await jump({ gravity: 400 }, { gravity: 2000 })).toBeLessThan(await jump({}));
  });
});

describe("what usePlatformerLevel returns", () => {
  const level = {
    hero: standing,
    blocks: [{ at: [500, FLOOR + 20], w: 1400, h: 40 }],
  };

  it("the hero of this visit, ready in the `onEnter` after the call", async () => {
    const seen: unknown[] = [];
    const { hero, go, given } = await start(level, (placed) =>
      onEnter(() => void seen.push(placed.hero.entityId)),
    );
    await go("Other");
    await go("Level");
    expect(given).toHaveLength(2);
    expect(hero.made).toHaveLength(2);
    expect(seen).toEqual(hero.made.map(({ id }) => id));
  });

  it("before the scene starts, reading the hero says when it is there", async () => {
    let error: unknown;
    await start(level, (placed) => {
      try {
        void placed.hero.entityId;
      } catch (thrown) {
        error = thrown;
      }
    });
    if (!(error instanceof GwenError)) throw new Error("the hero was there");
    expect(error.code).toBe("PLATFORMER:HERO_NOT_READY");
    expect(error.hint).toBe("Read `hero.entityId` in an `onEnter`, after the call.");
    expect(error.docsUrl).toBe(
      "https://gwenjs.github.io/platformer-2d/api/errors#platformer-hero-not-ready",
    );
  });

  it("gives the coins, in the order of the level", async () => {
    const coins = [
      [300, 100],
      [200, 100],
    ];
    const { coin, placed } = await start({ hero: standing, blocks: [floor], coins });
    expect(coin.made).toMatchObject(coins.map((at, i) => ({ id: placed.coins[i], at })));
  });

  const hero = { at: [0, 0] };
  const path = { from: -300, to: 40, speed: 5 };
  it.each<[string, Partial<PlatformerLevel>, PlacedLevel["bounds"]]>([
    ["the hero alone", {}, { x: 0, y: 0, width: 0, height: 0 }],
    [
      "the edges of the blocks",
      { blocks: [{ at: [100, 50], w: 20, h: 10 }] },
      { x: 0, y: 0, width: 110, height: 55 },
    ],
    [
      "a platform at its start and at both ends",
      { platforms: [{ at: [50, 80], w: 20, h: 10, ...path }] },
      { x: -310, y: 0, width: 370, height: 85 },
    ],
    [
      "a path up and down",
      { platforms: [{ at: [50, 80], w: 20, h: 10, ...path, vertical: true }] },
      { x: 0, y: -305, width: 60, height: 390 },
    ],
    [
      "the centre of the enemies",
      { enemies: [{ at: [0, -7], ...path }] },
      { x: -300, y: -7, width: 340, height: 7 },
    ],
    ["the coins", { coins: [[-9, 12]] }, { x: -9, y: 0, width: 9, height: 12 }],
    ["the respawn points", { respawns: [{ at: [-9, 12] }] }, { x: -9, y: 0, width: 9, height: 12 }],
  ])("bounds that hold %s", async (_what, part, bounds) => {
    expect((await start({ hero, blocks: [], ...part })).placed.bounds).toEqual(bounds);
  });

  it("bounds for a camera: the sides and the bottom of the level, to the pixel, and no top", async () => {
    const blocks = [{ at: [100.5, 50.3], w: 21, h: 10 }];
    const { bounds, cameraBounds } = (await start({ hero, blocks })).placed;
    expect(cameraBounds).toMatchObject({ x: bounds.x, width: bounds.width });
    // GWEN keeps the limits of a camera as numbers of 32 bits.
    expect(Math.fround(cameraBounds.y + cameraBounds.height)).toBe(Math.fround(55.3));
    // Higher than any hero goes.
    expect(cameraBounds.y).toBeLessThan(-100_000);
  });
});
