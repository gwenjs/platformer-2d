import { describe, expect, it } from "vitest";
import { freePlace } from "../src/free-place.js";
import type { PlatformerLevel } from "../src/index.js";

/** A hero of 20 by 40 that stands on the floor. */
const hero = { at: [240, 280], reach: { left: 10, right: 10, up: 20, down: 20 }, falls: false };
const floor = { at: [0, 320], w: 4000, h: 40 };
const level = (...blocks: PlatformerLevel["blocks"]): PlatformerLevel => ({
  hero: { at: [0, 280] },
  blocks: [floor, ...blocks],
});

describe("a hero that a save puts inside a block", () => {
  it.each([
    ["above it", { at: [240, 285], w: 200, h: 30 }, [240, 250]],
    ["to its left", { at: [330, 200], w: 200, h: 400 }, [220, 280]],
    ["to its right", { at: [145, 200], w: 200, h: 400 }, [255, 280]],
    ["below it", { at: [240, 250], w: 200, h: 30 }, [240, 285], { floor: 330 }],
  ])("goes to the nearest free place: %s", (_where, block, at, low = { floor: 320 }) => {
    const data = { ...level(block), blocks: [{ ...floor, at: [0, low.floor] }, block] };
    expect(freePlace(data, hero)).toEqual({ at, block: 1 });
  });

  it("reads the two sides of a hero whose collider is not on its centre", () => {
    const wide = { ...hero, reach: { ...hero.reach, left: 10, right: 50 } };
    const wall = { at: [320, 200], w: 100, h: 400 };
    expect(freePlace(level(wall), hero)).toEqual({ at: hero.at });
    expect(freePlace(level(wall), wide)).toEqual({ at: [220, 280], block: 1 });
  });

  it("does not go into another block", () => {
    const [low, high] = [
      { at: [240, 285], w: 200, h: 30 },
      { at: [240, 220], w: 160, h: 100 },
    ];
    // Above the two: 170 - 20. To the left of the first: 140 - 10.
    expect(freePlace(level(low, high), hero)).toEqual({ at: [130, 280], block: 1 });
  });

  it("stays in the level: under the floor or past its end, it falls for ever", () => {
    const deep = { ...hero, at: [240, 335] };
    expect(freePlace(level(), deep)).toEqual({ at: [240, 280], block: 0 });
    const end = { at: [1995, 100], w: 40, h: 480 };
    const last = { ...hero, at: [2000, 280] };
    expect(freePlace(level(end), last)).toEqual({ at: [1965, 280], block: 1 });
  });

  it("goes back to its start from under the level, not from the edge of its floor", () => {
    // The floor ends at 340, and the hero is 20 from its centre to its top.
    const beside = (y: number) => ({ ...hero, at: [2100, y], falls: true });
    expect(freePlace(level(), beside(360))).toEqual({ at: [2100, 360] });
    expect(freePlace(level(), beside(361))).toEqual({ at: [0, 280], fell: true });
    // It stands there, on a floor of the game.
    expect(freePlace(level(), { ...beside(361), falls: false })).toEqual({ at: [2100, 361] });
  });

  it("goes to its start when it is nearer", () => {
    const solid = { at: [0, 0], w: 4000, h: 4000 };
    const lid = { at: [1050, -2020], w: 1900, h: 40 };
    const data = { hero: { at: [0, -2020] }, blocks: [solid, lid] };
    expect(freePlace(data, hero)).toEqual({ at: [0, -2020], block: 0 });
  });

  it("stays where it is when it only touches, with a rounding of the physics", () => {
    const wall = { at: [270, 200], w: 40, h: 400 };
    expect(freePlace(level(wall), hero)).toEqual({ at: hero.at });
    expect(freePlace(level({ ...wall, at: [269.9, 200] }), hero)).toEqual({ at: hero.at });
    expect(freePlace(level({ ...wall, at: [268, 200] }), hero)).toEqual({
      at: [238, 280],
      block: 1,
    });
  });

  it("reads the centre alone of a hero of unknown size", () => {
    const point = { ...hero, reach: { left: 0, right: 0, up: 0, down: 0 } };
    expect(freePlace(level({ at: [300, 200], w: 100, h: 400 }), point)).toEqual({ at: hero.at });
    expect(freePlace(level({ at: [280, 200], w: 100, h: 400 }), point)).toEqual({
      at: [230, 280],
      block: 1,
    });
  });
});
