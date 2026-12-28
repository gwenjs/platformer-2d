// @vitest-environment jsdom
// The input plugin listens to nothing when there is no `window`.
import { useHook } from "#gwen/core";
import { bind, Composite, defineInputContext, InputPlugin, Keys } from "@gwenjs/input";
import type { InputPluginConfig } from "@gwenjs/input";
import type {} from "@gwenjs/input/augment";
import { useBoxCollider } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, usePlatformerMovement } from "../src/index.js";
import type { PlatformerMovement } from "../src/index.js";
import { createPlatformerContext, Move, usePlayerIntent } from "../src/player.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** A hero on a floor, that the real input plugin moves. `key` sends a real keyboard event. */
async function play(config: InputPluginConfig, player?: number) {
  const world = await openWorld();
  const eventTarget = new EventTarget();
  await world.engine.use(InputPlugin({ ...config, eventTarget }));
  await world.block({ x: 0, y: 320, w: 2000, h: 40, group: Groups.ground });
  let movement: PlatformerMovement | undefined;
  const jumps: string[] = [];
  await world.spawn(0, 279, () => {
    movement = usePlatformerMovement({ intent: usePlayerIntent(player) });
    useBoxCollider({ w: 20, h: 40, group: Groups.hero });
    useHook("platformer:jump", (_hero, kind) => void jumps.push(kind));
  });
  await world.advance(5);
  if (movement === undefined) throw new Error("the hero did not start");
  const { velocity } = movement;
  const key = async (
    type: "keydown" | "keyup",
    code: string,
  ): Promise<{ x: number; y: number }> => {
    eventTarget.dispatchEvent(new KeyboardEvent(type, { code }));
    await world.advance(1);
    return { ...velocity };
  };
  return { key, jumps, advance: world.advance, input: world.engine.inject("input") };
}

describe("usePlayerIntent", () => {
  it("moves the hero with the keys of the kit: run, jump, and a short jump on release", async () => {
    const { key } = await play({ contexts: [createPlatformerContext()] });
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    expect(await key("keydown", Keys.Space)).toEqual({ x: 240, y: -600 });
    expect(await key("keyup", Keys.ArrowRight)).toEqual({ x: 0, y: -575 });
    expect(await key("keyup", Keys.Space)).toEqual({ x: 0, y: -275 });
  });

  it("a button that stays down jumps once", async () => {
    const { key, jumps, advance } = await play({ contexts: [createPlatformerContext()] });
    await key("keydown", Keys.Space);
    await advance(120);
    expect(jumps).toEqual(["ground"]);
  });

  it("two keys for the same side do not run twice as fast", async () => {
    const wasd = defineInputContext("wasd", {
      priority: 1,
      bindings: [
        bind(Move, Composite({ negative: Keys.A, positive: Keys.D })),
        bind(Move, Composite({ negative: Keys.ArrowLeft, positive: Keys.ArrowRight })),
      ],
    });
    const { key } = await play({ contexts: [wasd] });
    await key("keydown", Keys.D);
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    await key("keyup", Keys.D);
    await key("keyup", Keys.ArrowRight);
    await key("keydown", Keys.A);
    expect(await key("keydown", Keys.ArrowLeft)).toEqual({ x: -240, y: 0 });
  });

  it("reads the player that it is given", async () => {
    const { key, input } = await play({ contexts: [createPlatformerContext()], players: 2 }, 1);
    input.player(0).deactivateContext("platformer:controls");
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    input.player(1).deactivateContext("platformer:controls");
    expect(await key("keydown", Keys.ArrowLeft)).toEqual({ x: 0, y: 0 });
  });
});
