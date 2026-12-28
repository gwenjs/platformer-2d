// A shipped game with no `canEnter`: GWEN builds it with no guards, and the next move then begins in
// the same step as the end of the one before.
import { afterEach, expect, it, vi } from "vitest";
import { defineWorld } from "../src/world.js";
import { levels, names, play, settle } from "./support/levels.js";
import { closeWorlds } from "./support/world.js";

vi.hoisted(() => vi.stubGlobal("__GWEN_SCENE_GUARDS__", false));
afterEach(async () => {
  await closeWorlds();
  vi.unstubAllGlobals();
});

it("a door gives way to the next one while its level loads: the hero is at the place of the last one", async () => {
  let loaded: () => void = () => undefined;
  const preload = () => new Promise<void>((resolve) => (loaded = resolve));
  const doors = [
    { from: "cave", at: [80, 270], w: 20, to: "castle" },
    { from: "cave", at: [160, 270], w: 20, to: "castle", place: "tower" },
  ] as const;
  const world = defineWorld({ start: "cave", levels, scenes: { castle: "Boss" }, doors });
  const game = await play(world, { boss: { preload } });
  await game.walk(2);
  loaded();
  await settle(game.world);
  loaded();
  await settle(game.world);
  expect(names(game)).toEqual(["cave", "castle", "castle"]);
  expect(game.now()).toEqual(["castle", 250, 680]);
});
