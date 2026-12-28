// How long a scene takes to enter, with 1,000 blocks: one actor for all of them, or one for each.
import { onEnter } from "#gwen/scene";
import { afterEach, expect, it } from "vitest";
import type { PlatformerLevel } from "../../src/index.js";
import { enterLevel, levelActors } from "../support/level.js";
import { closeWorlds, openWorld } from "../support/world.js";

afterEach(closeWorlds);

const COUNT = 1000;
const ROUNDS = 15;
/** The same blocks, and the same actor for both: a name makes a block an actor of its own. */
const blocks = (named: boolean): PlatformerLevel["blocks"] =>
  Array.from({ length: COUNT }, (_, i) => ({
    at: [(i % 50) * 64 - 1600, Math.floor(i / 50) * 64 + 100],
    w: 32 + (i % 4) * 8,
    h: 16 + (i % 3) * 8,
    ...(named ? { name: `block ${i}` } : {}),
  }));

/** The time of the `onEnter` of the level, in milliseconds. */
async function enter(
  level: Pick<PlatformerLevel, "hero" | "blocks">,
): Promise<{ time: number; actors: number }> {
  const world = await openWorld(60, COUNT + 24);
  const { hero, block } = levelActors();
  let from = 0;
  let time = 0;
  await enterLevel(
    world,
    level,
    { hero: hero.actor, block: block.actor },
    {
      before: () => onEnter(() => void (from = performance.now())),
      after: () => onEnter(() => void (time = performance.now() - from)),
    },
  );
  await closeWorlds();
  return { time, actors: block.made.length };
}
const median = (times: readonly number[]): number =>
  [...times].sort((a, b) => a - b)[times.length >> 1] ?? Number.NaN;

it("1,000 blocks with no name are entered in less than half the time of 1,000 actors", async () => {
  const hero = { at: [0, 0] };
  const merged = { hero, blocks: blocks(false) };
  const apart = { hero, blocks: blocks(true) };
  const times: { merged: number[]; apart: number[] } = { merged: [], apart: [] };
  let made: number[] = [];
  // The first round is the one of the compiler.
  for (let round = 0; round <= ROUNDS; round += 1) {
    const now = { merged: await enter(merged), apart: await enter(apart) };
    if (round === 0) continue;
    times.merged.push(now.merged.time);
    times.apart.push(now.apart.time);
    made = [now.merged.actors, now.apart.actors];
  }
  const result = { merged: median(times.merged), apart: median(times.apart) };
  process.stdout.write(
    `enter, median of ${ROUNDS}: ${result.merged.toFixed(2)} ms in one actor, ${result.apart.toFixed(2)} ms in ${COUNT} actors\n`,
  );
  expect(made).toEqual([1, COUNT]);
  expect(result.merged).toBeLessThan(result.apart / 2);
});
