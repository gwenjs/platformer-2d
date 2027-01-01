// The places of a level of a world, in dev: all of them are read when the level starts.
import { afterEach, expect, it } from "vitest";
import { levels, play } from "./support/levels.js";
import { closeWorlds } from "./support/world.js";

afterEach(closeWorlds);

/** The start of a world whose only level has this place, where no door leads. */
const start = (attic: readonly number[] | undefined) => {
  // As a file that nobody typed.
  const forest = Object.assign({ ...levels.forest }, { places: { gate: [400, 480], attic } });
  return play({ start: "forest", levels: { forest }, doors: [] });
};

it.each([
  [
    "in a block",
    [400, 510],
    "level.places.attic is inside level.blocks.0. Move the place up by 10 or more: +y is down.",
  ],
  ["with no value", undefined, "level.places.attic is undefined. Give [x, y]: two finite numbers."],
])("a place %s stops the level, and no door leads there", async (_what, attic, line) => {
  await expect(start(attic)).rejects.toMatchObject({
    code: "PLATFORMER:LEVEL_INVALID",
    composable: "useWorldLevel",
    message: expect.stringContaining(`The level cannot start:\n- ${line}`),
  });
});

it("a place on the edge of a block is right", async () => {
  expect((await start([400, 500])).now()[0]).toBe("forest");
});
