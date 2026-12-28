// @vitest-environment jsdom
// The input plugin listens to nothing when there is no `window`.
import { useHook } from "#gwen/core";
import { bind, Composite, defineInputContext, InputPlugin, Keys } from "@gwenjs/input";
import type { InputPluginConfig } from "@gwenjs/input";
import type {} from "@gwenjs/input/augment";
import { useBoxCollider } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, useLadder, usePlatformerMovement } from "../src/index.js";
import type { PlatformerIntent, PlatformerMovement } from "../src/index.js";
import { Climb, createPlatformerContext, Move, usePlayerIntent } from "../src/controls.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const KIT = { "platformer:controls": createPlatformerContext() };

/** A hero on a floor, that the real input plugin moves. `key` sends a real keyboard event. */
async function play(
  config: InputPluginConfig,
  player?: number,
  add: (movement: PlatformerMovement) => void = () => undefined,
) {
  const world = await openWorld();
  const eventTarget = new EventTarget();
  await world.engine.use(InputPlugin({ ...config, eventTarget }));
  await world.block({ x: 0, y: 320, w: 2000, h: 40, group: Groups.ground });
  // Two ladders: the hero starts on one, and the other is on its way to the right.
  for (const x of [0, 150]) await world.block({ x, y: 200, w: 60, h: 400, group: Groups.ladder });
  let movement: PlatformerMovement | undefined;
  let last: PlatformerIntent | undefined;
  const jumps: string[] = [];
  const hero = await world.spawn(0, 279, () => {
    const intent = usePlayerIntent(player);
    movement = usePlatformerMovement({ intent: () => (last = intent()) });
    add(movement);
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
  return {
    key,
    jumps,
    y: () => last?.y,
    x: () => world.at(hero).x,
    advance: world.advance,
    input: world.engine.inject("input"),
  };
}

describe("usePlayerIntent", () => {
  it("moves the hero with the keys of the kit: run, jump, and a short jump on release", async () => {
    const { key } = await play({ contexts: KIT });
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    expect(await key("keydown", Keys.Space)).toEqual({ x: 240, y: -600 });
    expect(await key("keyup", Keys.ArrowRight)).toEqual({ x: 0, y: -575 });
    expect(await key("keyup", Keys.Space)).toEqual({ x: 0, y: -275 });
  });

  it("with no `useLadder`, a ladder and the up arrow change nothing: it jumps, down does nothing", async () => {
    const { key, jumps, y } = await play({ contexts: KIT });
    expect(await key("keydown", Keys.ArrowDown)).toEqual({ x: 0, y: 0 });
    expect([jumps, y()]).toEqual([[], 1]);
    await key("keyup", Keys.ArrowDown);
    expect(await key("keydown", Keys.ArrowUp)).toEqual({ x: 0, y: -600 });
    expect([jumps, y()]).toEqual([["ground"], -1]);
    expect(await key("keyup", Keys.ArrowUp)).toEqual({ x: 0, y: -287.5 });
  });

  it("runs through a ladder as if it was not there", async () => {
    const { key, x, advance } = await play({ contexts: KIT });
    await key("keydown", Keys.ArrowRight);
    await advance(60);
    expect(x()).toBeCloseTo(240, 0);
  });

  it("two keys for up do not climb twice as fast", async () => {
    const two = defineInputContext("two", {
      priority: 1,
      bindings: [Keys.W, Keys.R].map((up) =>
        bind(Climb, Composite({ negative: up, positive: Keys.S })),
      ),
    });
    const { key, y } = await play({ contexts: { two } });
    await key("keydown", Keys.W);
    await key("keydown", Keys.R);
    expect(y()).toBe(-1);
  });

  it("a button that stays down jumps once", async () => {
    const { key, jumps, advance } = await play({ contexts: KIT });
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
    const { key } = await play({ contexts: { wasd } });
    await key("keydown", Keys.D);
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    await key("keyup", Keys.D);
    await key("keyup", Keys.ArrowRight);
    await key("keydown", Keys.A);
    expect(await key("keydown", Keys.ArrowLeft)).toEqual({ x: -240, y: 0 });
  });

  it("reads the player that it is given", async () => {
    const { key, input } = await play({ contexts: KIT, players: 2 }, 1);
    input.player(0).deactivateContext("platformer:controls");
    expect(await key("keydown", Keys.ArrowRight)).toEqual({ x: 240, y: 0 });
    input.player(1).deactivateContext("platformer:controls");
    expect(await key("keydown", Keys.ArrowLeft)).toEqual({ x: 0, y: 0 });
  });
});

describe("the keys of the kit on a ladder", () => {
  /** A hero that climbs with the up arrow still down. */
  async function climbing() {
    const game = await play({ contexts: KIT }, undefined, useLadder);
    // The up arrow is a key for the jump too: on a ladder it climbs.
    expect(await game.key("keydown", Keys.ArrowUp)).toEqual({ x: 0, y: -120 });
    await game.advance(30);
    expect(game.jumps).toEqual([]);
    return game;
  }

  it("the up arrow pressed again climbs, and does not jump", async () => {
    const { key, jumps } = await climbing();
    expect(await key("keyup", Keys.ArrowUp)).toEqual({ x: 0, y: 0 });
    expect(await key("keydown", Keys.ArrowUp)).toEqual({ x: 0, y: -120 });
    expect(jumps).toEqual([]);
  });

  it("the space bar alone jumps from it", async () => {
    const { key, jumps } = await climbing();
    expect(await key("keyup", Keys.ArrowUp)).toEqual({ x: 0, y: 0 });
    expect(await key("keydown", Keys.Space)).toEqual({ x: 0, y: -600 });
    expect(jumps).toEqual(["air"]);
  });

  it("the space bar with the down arrow jumps from it", async () => {
    const { key, jumps } = await climbing();
    await key("keyup", Keys.ArrowUp);
    await key("keydown", Keys.ArrowDown);
    expect(await key("keydown", Keys.Space)).toEqual({ x: 0, y: -600 });
    expect(jumps).toEqual(["air"]);
  });

  it.each([Keys.ArrowLeft, Keys.ArrowRight])(
    "%s alone leaves it, and the hero falls",
    async (side) => {
      const { key, jumps, advance } = await climbing();
      await key("keyup", Keys.ArrowUp);
      await key("keydown", side);
      await advance(30);
      const { x, y } = await key("keyup", Keys.ArrowDown);
      expect([Math.abs(x), y > 0, jumps]).toEqual([240, true, []]);
    },
  );

  it("with the up arrow still down, the space bar jumps too, and the hero stays off the ladder", async () => {
    const { key, jumps, advance } = await climbing();
    expect(await key("keydown", Keys.Space)).toEqual({ x: 0, y: -600 });
    await advance(40);
    expect((await key("keyup", Keys.Space)).y).toBeGreaterThan(120);
    expect(jumps).toEqual(["air"]);
  });
});
