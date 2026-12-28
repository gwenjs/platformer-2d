// The four moves of the kit on one hero, in each order of the calls.
import { afterEach, expect, it } from "vitest";
import { Groups, useDash, useDoubleJump, useLadder, useWallSlide } from "../src/index.js";
import type { PlatformerMovement } from "../src/index.js";
import { AT_WALL, stage, WALL } from "./support/stage.js";
import { closeWorlds } from "./support/world.js";

afterEach(closeWorlds);

const MOVES = ["dash", "ladder", "wall slide", "double jump"] as const;
type Name = (typeof MOVES)[number];
const orders = (names: readonly Name[]): Name[][] =>
  names.length === 0
    ? [[]]
    : names.flatMap((name) =>
        orders(names.filter((other) => other !== name)).map((rest) => [name, ...rest]),
      );

/** What the player holds, and for how many steps. */
const TAPE: readonly { steps: number; x?: number; y?: number; jump?: true; dash?: true }[] = [
  { steps: 20, x: 1 },
  // On the wall: the wall slide and the double jump want this press.
  { steps: 3, x: 1, jump: true },
  { steps: 12, x: -1 },
  { steps: 3, x: -1, jump: true },
  // Down to the ladder, along the wall: the slide and the ladder want each step there.
  { steps: 80, x: 1 },
  { steps: 15, x: 1, y: 1 },
  { steps: 8, x: 1, y: -1 },
  // The dash wants a step of the ladder.
  { steps: 12, x: 1, y: -1, dash: true },
  { steps: 20, x: 1, y: 1 },
  // The ladder, the wall slide and the double jump want this press.
  { steps: 3, x: 1, y: 1, jump: true },
  { steps: 10, x: 1, y: 1 },
  { steps: 3, x: 1, y: 1, jump: true },
  { steps: 30, x: -1 },
  { steps: 5, jump: true },
  { steps: 60 },
];

/** What the hero did with this tape. */
async function run(order: readonly Name[]) {
  const pad = { dash: false };
  const { world, hero, move, jumps } = await stage(
    (movement: PlatformerMovement) => {
      const made = {
        dash: () => useDash(movement, { pressed: () => pad.dash }),
        ladder: () => useLadder(movement),
        "wall slide": () => useWallSlide(movement),
        "double jump": () => useDoubleJump(movement),
      };
      return order.map((name) => ({ name, move: made[name]() }));
    },
    { x: AT_WALL - 5 },
  );
  await world.block({ x: WALL + 20, y: 0, w: 40, h: 4000, group: Groups.ground });
  await world.block({ x: WALL - 30, y: 420, w: 60, h: 1000, group: Groups.ladder });
  const path: unknown[] = [];
  const used = new Set<Name>();
  for (const { steps, x = 0, y = 0, jump = false, dash = false } of TAPE) {
    Object.assign(hero.hold, { x, y, jump });
    pad.dash = dash;
    for (let i = 0; i < steps; i += 1) {
      await world.advance(1);
      pad.dash = false;
      const active = move.flatMap(({ name, move }) =>
        "active" in move && move.active ? [name] : [],
      );
      for (const name of active) used.add(name);
      path.push([world.at(hero.id), { ...hero.movement.velocity }, active.join()]);
    }
  }
  return { path, jumps, used: [...used].sort() };
}

it("the four moves work on one hero, and no order of the calls changes a step", async () => {
  const [first = [], ...others] = orders(MOVES);
  const expected = await run(first);
  expect(expected.used).toEqual(["dash", "ladder", "wall slide"]);
  expect(expected.jumps).toEqual(["air", "air", "air", "air"]);
  expect(others).toHaveLength(23);
  for (const order of others) expect([order, await run(order)]).toEqual([order, expected]);
});
