// The ready score, on the screen.
import { useActor } from "#gwen/actor";
import { createEntityId, emit } from "#gwen/core";
import { defineScene, onEnter } from "#gwen/scene";
import { useStore } from "#gwen/store";
import { onAfterUpdate } from "#gwen/system";
import { createRealEngine, startScenes } from "@gwenjs/core/testing";
import type { RealEngineHandle } from "@gwenjs/core/testing";
import { afterEach, expect, it } from "vitest";
import { ScoreText } from "../src/hud.js";
import { Score, useScore } from "../src/index.js";
import { shown } from "./support/hud.js";
import { enterLevel, levelActors } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

const opened: RealEngineHandle[] = [];
afterEach(async () => {
  for (const handle of opened.splice(0)) await handle.dispose();
  await closeWorlds();
  // A text that stays would be in the next test.
  expect(shown()).toEqual([]);
});

const [HERO, OTHER] = [createEntityId(1, 0), createEntityId(2, 0)];

/** A game with no physics, whose scene has the ready score. `beside` is the rest of its scene. */
async function play(beside: () => void = () => undefined) {
  const handle = await createRealEngine({ variant: "light", maxEntities: 8 });
  opened.push(handle);
  const { engine } = handle;
  const Level = defineScene("Level", () => {
    beside();
    const scores = useActor(ScoreText);
    onEnter(() => void scores.spawn());
  });
  await startScenes(engine, (registry) => registry.register(Level), "Level");
  return {
    frame: () => handle.advance(1, 1 / 60),
    send: (name: "platformer:coin" | "platformer:stomp") =>
      engine.run(() => emit(name, OTHER, HERO)),
  };
}

it("shows the points from the first frame, and writes them again only when they change", async () => {
  const { frame, send } = await play();
  await frame();
  expect(shown()).toEqual([{ name: "score", corner: "top-left", texts: ["SCORE 0"] }]);
  send("platformer:coin");
  send("platformer:coin");
  await frame();
  await frame();
  send("platformer:stomp");
  await frame();
  expect(shown()[0]?.texts).toEqual(["SCORE 0", "SCORE 2"]);
});

it("shows what the game says that a coin and an enemy are worth", async () => {
  const { frame, send } = await play(() => void useScore({ coin: 10, stomp: 100 }));
  send("platformer:coin");
  send("platformer:stomp");
  await frame();
  expect(shown()[0]?.texts.at(-1)).toBe("SCORE 110");
});

it("shows the points of an event that comes late in the frame", async () => {
  let dies = false;
  const { frame } = await play(() => {
    useScore({ stomp: 100 });
    // An event that the game sends late in the frame.
    onAfterUpdate(() => dies && void emit("platformer:stomp", OTHER, HERO));
  });
  dies = true;
  await frame();
  expect(shown()[0]?.texts).toEqual(["SCORE 100"]);
});

it("shows the points that the game writes itself", async () => {
  let score = { points: 0 };
  const { frame } = await play(() => void (score = useStore(Score)));
  score.points = 7;
  await frame();
  expect(shown()[0]?.texts.at(-1)).toBe("SCORE 7");
});

it("is the score of a level: it leaves with it, and starts again at 0", async () => {
  const world = await openWorld();
  const level = { hero: { at: [0, 0] }, blocks: [] } as const;
  const { hero, block } = levelActors();
  const actors = { hero: hero.actor, block: block.actor, score: ScoreText };
  const go = await enterLevel(world, level, actors);
  world.engine.run(() => emit("platformer:coin", OTHER, HERO));
  await world.advance(1);
  expect(shown().map(({ texts }) => texts.at(-1))).toEqual(["SCORE 1"]);
  await go("Other");
  await world.advance(1);
  expect(shown()).toEqual([]);
  await go("Level");
  await world.advance(1);
  expect(shown().map(({ texts }) => texts)).toEqual([["SCORE 0"]]);
});
