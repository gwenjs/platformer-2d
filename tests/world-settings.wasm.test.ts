// What a world gives to each of its levels, and the way from one to the other, on the real WASM.
import { useEngine } from "#gwen/core";
import { onTransitionEnter, onTransitionExit } from "#gwen/scene";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlatformerMotion } from "../src/index.js";
import { defineWorld } from "../src/world.js";
import { at, levels, names, play, settle } from "./support/levels.js";
import type { Game } from "./support/levels.js";
import { closeWorlds } from "./support/world.js";

afterEach(closeWorlds);

const toForest = { from: "cave", at, to: "forest", place: "gate" } as const;
const doors = [toForest, { from: "forest", at: [500, 470], to: "castle" }] as const;

describe("the settings of a world", () => {
  it("are over the ones of the kit, then the level, then its hero: the last one wins", async () => {
    const { cave, forest, castle } = levels;
    const game = await play(
      defineWorld({
        start: "cave",
        run: 111,
        jump: 222,
        gravity: 333,
        levels: {
          cave,
          forest: { ...forest, jump: 444, hero: { ...forest.hero, gravity: 555 } },
          castle,
        },
        doors,
      }),
    );
    await game.walk();
    await game.walk();
    expect(game.heroes.map(({ props }) => props)).toEqual([
      { at: [0, 280], run: 200, jump: 222, gravity: 333 },
      { at: [400, 480], run: 111, jump: 444, gravity: 555 },
      { at: [0, 680], run: 111, jump: 222, gravity: 333 },
    ]);
  });

  /** How high the hero jumps from the floor of its level. */
  async function jump(game: Game): Promise<number> {
    const [, , floor] = game.now();
    let top = floor;
    game.hold.jump = true;
    for (let i = 0; i < 90; i += 1) {
      await game.world.advance(1);
      top = Math.min(top, game.now()[2]);
    }
    game.hold.jump = false;
    return floor - top;
  }

  it("a gravity for all, another one in a level: its hero jumps higher there, and not after", async () => {
    const { forest } = levels;
    const world = defineWorld({
      start: "cave",
      gravity: 2000,
      levels: { ...levels, forest: { ...forest, gravity: 1000 } },
      doors,
    });
    const game = await play(world);
    const heights = [await jump(game)];
    await game.walk();
    heights.push(await jump(game));
    await game.walk();
    heights.push(await jump(game));
    const { jump: speed } = createPlatformerMotion().settings;
    for (const [i, gravity] of [2000, 1000, 2000].entries())
      expect(Math.abs((heights[i] ?? 0) / (speed ** 2 / (2 * gravity)) - 1)).toBeLessThan(0.1);
  });
});

it("a gravity of a world says once in dev that a crate keeps its own", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const game = await play(defineWorld({ start: "cave", gravity: 2000, levels, doors }));
  await game.walk();
  const said = warn.mock.calls.flat().filter((text) => String(text).includes("crate"));
  expect(said).toEqual([
    expect.stringContaining("A gravity in a level or a world is for the hero only"),
  ]);
});

describe("the way from one level to the other", () => {
  it("waits for the animation of the author: before the level leaves, then once the next one is there", async () => {
    const seen: [string, string, number, number][] = [];
    let end: () => void = () => undefined;
    const animation = (name: string) => async () => {
      const [level, x, y] = game.now();
      seen.push([name, level, x, y]);
      await new Promise<void>((resolve) => (end = resolve));
    };
    const game: Game = await play(defineWorld({ start: "cave", levels, doors }), {
      onBuild(level) {
        if (level === "cave") onTransitionExit(animation("fade out"));
        else {
          // As the guide writes it: GWEN holds the game on the way out only.
          const { time } = useEngine();
          onTransitionEnter(async () => {
            const release = time.holdSimulation();
            try {
              await animation("fade in")();
            } finally {
              release();
            }
          });
        }
      },
    });
    await game.walk();
    expect(seen.map(([name, level]) => [name, level])).toEqual([["fade out", "cave"]]);
    // As long as it lasts, the level is there, and its hero waits.
    const before = game.now();
    game.hold.x = -1;
    await game.world.advance(40);
    game.hold.x = 0;
    expect([game.now(), names(game)]).toEqual([before, ["cave"]]);
    end();
    await settle(game.world);
    expect(seen.slice(1)).toEqual([["fade in", "forest", 400, 480]]);
    game.hold.x = -1;
    await game.world.advance(40);
    expect([game.now(), names(game)]).toEqual([
      ["forest", 400, 480],
      ["cave", "forest"],
    ]);
    end();
    await settle(game.world);
    expect(game.now()[1]).toBeLessThan(390);
  });
});
