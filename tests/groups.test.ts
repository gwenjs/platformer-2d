import type { PhysicsGroup } from "@gwenjs/physics2d";
import { describe, expect, it } from "vitest";
import { Groups } from "../src/index.js";

const touch = (a: PhysicsGroup, b: PhysicsGroup): boolean =>
  (a.membership & b.filter) !== 0 && (b.membership & a.filter) !== 0;

describe("Groups", () => {
  it("are hero, enemy, ground, pickup and prop, and each pair touches or not", () => {
    const groups = Object.entries(Groups);
    const touching = Object.fromEntries(
      groups.map(([name, group]) => [
        name,
        groups.filter(([, other]) => touch(group, other)).map(([other]) => other),
      ]),
    );
    expect(touching).toEqual({
      hero: ["enemy", "ground", "pickup", "prop"],
      enemy: ["hero", "ground", "prop"],
      ground: ["hero", "enemy", "prop"],
      pickup: ["hero"],
      prop: ["hero", "enemy", "ground", "prop"],
    });
  });
});
