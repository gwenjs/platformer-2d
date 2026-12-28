// @vitest-environment jsdom
// The message of a wrong level, on the page of the game. After a save: `e2e/cave.dev.pw.ts`.
import { defineScene } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { afterEach, expect, it } from "vitest";
import { usePlatformerLevel } from "../src/index.js";
import { levelActors } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const messages = () => [...document.querySelectorAll("[role=alert]")].map((box) => box.textContent);

it("stays when the game goes back to the scene before, until a click", async () => {
  const world = await openWorld();
  const { hero, block } = levelActors();
  const Menu = defineScene("Menu", () => undefined);
  const Level = defineScene("Level", () => {
    const level = { hero: { at: [0, 0] }, blocks: [{ at: [0, 100], w: 10, h: 0 }] };
    usePlatformerLevel(level, { hero: hero.actor, block: block.actor });
  });
  await startScenes(
    world.engine,
    (registry) => [Menu, Level].forEach((one) => registry.register(one)),
    "Menu",
  );
  const scenes = world.engine.inject("scenes");
  await expect(scenes.replace("Level")).rejects.toThrow("The level cannot start");
  expect(scenes.current).toBe("Menu");
  expect(messages()).toEqual([
    "The level cannot start:\n- level.blocks.0.h is 0. Give a finite number above 0.",
  ]);
  document.querySelector<HTMLElement>("[role=alert]")?.click();
  expect(messages()).toEqual([]);
});
