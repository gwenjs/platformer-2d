// The moves that a game adds to a hero of physics2d.
import { afterEach, expect, it } from "vitest";
import { Groups } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import type { TestHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;

/** A hero that falls from a little above the floor. */
async function stage(above = 1): Promise<{ world: World; hero: TestHero }> {
  const world = await openWorld();
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  return { world, hero: await spawnHero(world, 0, STANDING - above) };
}
/** How high the hero goes above the floor in 90 steps. */
async function top(world: World, hero: TestHero): Promise<number> {
  let height = 0;
  for (let i = 0; i < 90; i += 1) {
    await world.advance(1);
    height = Math.max(height, STANDING - world.at(hero.id).y);
  }
  return height;
}
const untilGrounded = async (world: World, hero: TestHero): Promise<void> => {
  for (let i = 0; i < 120 && !hero.movement.grounded; i += 1) await world.advance(1);
  expect(hero.movement.grounded).toBe(true);
};

it("launch: a spring sends the hero up at the step where it falls on it", async () => {
  const { world, hero } = await stage(100);
  await untilGrounded(world, hero);
  hero.movement.launch({ y: -900 });
  // 900² / (2 × 1500), and half a step of the first speed.
  expect(await top(world, hero)).toBeCloseTo(277.5, -1);
});

it("launch: a hit throws the hero back until it lands", async () => {
  const { world, hero } = await stage();
  await untilGrounded(world, hero);
  hero.hold.x = 1;
  hero.movement.launch({ x: -300, y: -300 });
  await world.advance(2);
  await untilGrounded(world, hero);
  // 300 units per second, for the 0.4 s of the flight.
  expect(Math.abs(world.at(hero.id).x + 120)).toBeLessThan(10);
  const { x } = world.at(hero.id);
  await world.advance(30);
  expect(world.at(hero.id).x).toBeGreaterThan(x + 100);
});

it("teleport in onLand: no jump is left in the air where the hero comes back", async () => {
  const { world, hero } = await stage(50);
  hero.movement.onLand(() => hero.movement.teleport(0, 0));
  for (let i = 0; i < 60 && world.at(hero.id).y > 1; i += 1) await world.advance(1);
  hero.hold.jump = true;
  await world.advance(2);
  expect(hero.movement.velocity.y).toBeGreaterThan(0);
});

it("teleport in an airJump rule: the hero still jumps", async () => {
  const { world, hero } = await stage(200);
  hero.movement.airJump(() => {
    hero.movement.teleport(0, STANDING - 100);
    return true;
  });
  hero.hold.jump = true;
  await world.advance(2);
  expect(hero.movement.velocity.y).toBe(-575);
});
