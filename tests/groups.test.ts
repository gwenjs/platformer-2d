import { describe, expect, it } from "vitest";
import { touching } from "./support/groups.js";

describe("Groups", () => {
  it("are hero, enemy, ground, pickup and prop, and each pair touches or not", () => {
    expect(touching()).toEqual({
      hero: ["enemy", "ground", "pickup", "prop"],
      enemy: ["hero", "ground", "prop"],
      ground: ["hero", "enemy", "prop"],
      pickup: ["hero"],
      prop: ["hero", "enemy", "ground", "prop"],
    });
  });
});
