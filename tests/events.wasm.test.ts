import { useEntityId } from "#gwen/actor";
import { emit, useHook } from "#gwen/core";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { PlatformerHooks } from "../src/index.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

describe("the events of the kit", () => {
  it("are jump, land, stomp, hurt, coin, reload and the ones of a respawn", () => {
    expect(Object.keys(PlatformerHooks).sort()).toEqual([
      "platformer:coin",
      "platformer:hurt",
      "platformer:jump",
      "platformer:land",
      "platformer:reload",
      "platformer:respawn",
      "platformer:respawn-point",
      "platformer:stomp",
    ]);
  });

  it("go from an actor of the game to a listener of the game", async () => {
    const world = await openWorld();
    const heard: [EntityId, EntityId][] = [];
    const hero = await world.spawn(0, 0, () => {
      useHook("platformer:coin", (...ids) => void heard.push(ids));
    });
    const coin = await world.spawn(0, 0, () => {
      emit("platformer:coin", useEntityId(), hero);
    });
    expect(coin).not.toBe(hero);
    expect(heard).toEqual([[coin, hero]]);
  });
});
