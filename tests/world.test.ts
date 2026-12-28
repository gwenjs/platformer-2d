import { expect, it } from "vitest";
import { defineWorld } from "../src/world.js";
import json from "./fixtures/world.json";

it("defineWorld gives back the world that it gets", () => {
  expect(defineWorld(json)).toBe(json);
});
