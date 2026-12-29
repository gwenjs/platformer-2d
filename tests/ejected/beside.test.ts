// The copies of a game beside the actors of the kit. `src/actors.js` is the copies here.
import type { ActorDefinition } from "#gwen/actor";
import { useActor } from "#gwen/actor";
import { defineScene, onEnter } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { afterEach, expect, it } from "vitest";
import { Coin as Copy } from "../../src/actors.js";
import { Coin } from "../../src/actors/coin.js";
import { drawn } from "../support/renderer.js";
import { closeWorlds, openWorld } from "../support/world.js";

afterEach(closeWorlds);

it("a game may have the actor of the kit and its own copy", async () => {
  expect(Copy).not.toBe(Coin);
  const { engine, advance } = await openWorld();
  const names: string[] = [];
  const add = (actor: ActorDefinition<void, void>, x: number) => {
    const coins = useActor(actor);
    names.push(actor.__actorName__);
    onEnter(() => void coins.spawn({ at: [x, 0] }));
  };
  const Level = defineScene("Level", () => {
    add(Coin, 100);
    add(Copy, 200);
  });
  await startScenes(engine, (registry) => registry.register(Level), "Level");
  await advance(1);
  expect(drawn().map(({ x }) => x)).toEqual([100, 200]);
  expect(names).toEqual(["platformer:coin", "coin"]);
});
