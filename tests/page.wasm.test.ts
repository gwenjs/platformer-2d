// @vitest-environment jsdom
// The message of a wrong level, or of a wrong world, on the page of the game. The save of a real file:
// `e2e/cave.dev.pw.ts` and `e2e/two-levels.dev.pw.ts`.
import { defineScene } from "#gwen/scene";
import { hotReplaceScene, startScenes } from "@gwenjs/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { usePlatformerLevel } from "../src/index.js";
import { defineWorld } from "../src/world.js";
import { levelActors } from "./support/level.js";
import { worldOf as otherFile } from "./support/other@2.js";
import { worldOf as thirdFile } from "./support/third@2.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(async () => {
  await closeWorlds();
  document.body.replaceChildren();
});

const messages = () => [...document.querySelectorAll("[role=alert]")].map((box) => box.textContent);

/** A game in its menu, after a wrong level. */
async function refused() {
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
  expect(messages()).toEqual([
    "The level cannot start:\n- level.blocks.0.h is 0. Give a finite number above 0.",
  ]);
  return scenes;
}

it("stays when the game goes back to the scene before, until a click", async () => {
  const scenes = await refused();
  expect(scenes.current).toBe("Menu");
  document.querySelector<HTMLElement>("[role=alert]")?.click();
  expect(messages()).toEqual([]);
  expect(document.body.childElementCount).toBe(0);
});

it("goes away when the game stops", async () => {
  await refused();
  await closeWorlds();
  expect(messages()).toEqual([]);
  expect(document.body.childElementCount).toBe(0);
});

describe("a level that is saved while the game runs", () => {
  /** A game on a level with one block, and what a save of its size does. */
  async function play() {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const scene = (w: number, h: number) =>
      defineScene("Level", () => {
        const level = { hero: { at: [0, 0] }, blocks: [{ at: [0, 100], w, h }] };
        usePlatformerLevel(level, { hero: hero.actor, block: block.actor });
      });
    let shown = scene(10, 10);
    await startScenes(world.engine, (registry) => registry.register(shown), "Level");
    return {
      blocks: block.made,
      async save(w: number, h: number) {
        const edited = scene(w, h);
        await hotReplaceScene(shown, edited);
        shown = edited;
      },
    };
  }

  it("shows the mistakes of the last save, until the fix", async () => {
    const game = await play();
    expect(messages()).toEqual([]);
    await game.save(10, 0);
    await game.save(0, 10);
    expect(messages()).toEqual([
      "The level cannot start:\n- level.blocks.0.w is 0. Give a finite number above 0.",
    ]);
    await game.save(10, 20);
    expect(messages()).toEqual([]);
    expect(game.blocks.at(-1)?.props.boxes).toMatchObject([{ w: 10, h: 20 }]);
  });
});

describe("a wrong world, with no game yet", () => {
  const levels = { cave: { hero: { at: [0, 0] }, blocks: [] } };
  /** As a JSON file gives it: TypeScript does not know the names. */
  const worldOf = (start: string) => defineWorld({ start, levels, doors: [] });
  const said = (start: string) =>
    `The world cannot start:\n- world.start is "${start}". The levels are: cave.\n\nIf this message stays after the fix, load the page again.`;

  it("shows its message, one at a time, until the next good save", () => {
    // One line for both: a file that is saved asks from the same place.
    for (const start of ["sun", "moon"]) expect(() => worldOf(start)).toThrow("cannot start");
    expect(messages()).toEqual([said("moon")]);
    worldOf("cave");
    expect(messages()).toEqual([]);
    // Nothing of it is left on the page.
    expect(document.body.childElementCount).toBe(0);
  });

  it("goes away when the good world is at another line of its file, out of its function", () => {
    expect(() => worldOf("moon")).toThrow("cannot start");
    defineWorld({ start: "cave", levels, doors: [] });
    expect(messages()).toEqual([]);
  });

  it("stays while another file is right, or wrong too", () => {
    expect(() => otherFile("sun")).toThrow("cannot start");
    worldOf("cave");
    expect(messages()).toEqual([said("sun")]);
    expect(() => worldOf("moon")).toThrow("cannot start");
    expect(messages()).toEqual([said("sun"), said("moon")]);
    otherFile("cave");
    expect(messages()).toEqual([said("moon")]);
  });

  it("stays while a file with the same end of address is right", () => {
    expect(() => otherFile("sun")).toThrow("cannot start");
    thirdFile("cave");
    expect(messages()).toEqual([said("sun")]);
  });

  it("throws its own error when the page has no body yet", () => {
    const { body } = document;
    body.remove();
    try {
      expect(() => worldOf("moon")).toThrow("The world cannot start");
    } finally {
      document.documentElement.append(body);
    }
  });

  it("is beside the one of a level: the two are not mixed", async () => {
    await refused();
    expect(() => worldOf("moon")).toThrow("cannot start");
    const boxes = [...document.querySelectorAll<HTMLElement>("[role=alert]")];
    expect(boxes.map((box) => box.style.position)).toEqual(["", ""]);
    expect(new Set(boxes.map((box) => box.parentElement)).size).toBe(1);
    expect(boxes[0]?.parentElement?.style.position).toBe("fixed");
    worldOf("cave");
    expect(messages()).toHaveLength(1);
  });
});
