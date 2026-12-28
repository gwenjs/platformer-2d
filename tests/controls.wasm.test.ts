// @vitest-environment jsdom
// The input plugin listens to nothing when there is no `window`.
import { createRealEngine } from "@gwenjs/core/testing";
import type { RealEngineHandle } from "@gwenjs/core/testing";
import {
  bind,
  Composite,
  defineAction,
  defineInputContext,
  InputPlugin,
  Keys,
} from "@gwenjs/input";
import type { InputContextDef } from "@gwenjs/input";
import type {} from "@gwenjs/input/augment";
import { afterEach, describe, expect, it } from "vitest";
import { Climb, createPlatformerContext, Jump, Move } from "../src/controls.js";

const opened: RealEngineHandle[] = [];
afterEach(async () => {
  for (const handle of opened.splice(0)) await handle.dispose();
});

/** The real input plugin on a real engine. `press` holds some keys for a frame, and reads. */
async function play(context: InputContextDef) {
  const handle = await createRealEngine({ variant: "light", maxEntities: 8 });
  opened.push(handle);
  const { engine } = handle;
  const eventTarget = new EventTarget();
  const defaultActiveContexts = [context.name];
  await engine.use(
    InputPlugin({ contexts: { [context.name]: context }, defaultActiveContexts, eventTarget }),
  );
  const player = engine.inject("input").player(0);
  const send = (type: "keydown" | "keyup", code: string): boolean =>
    eventTarget.dispatchEvent(new KeyboardEvent(type, { code }));
  return async (keys: readonly string[], move = Move, jump = Jump, climb = Climb) => {
    for (const code of keys) send("keydown", code);
    await handle.advance(1, 1 / 60);
    const read = {
      x: player.action(move).value,
      y: player.action(climb).value,
      jump: player.action(jump).isPressed,
    };
    for (const code of keys) send("keyup", code);
    await handle.advance(1, 1 / 60);
    return read;
  };
}

describe("createPlatformerContext", () => {
  it("runs and climbs with the arrows, and jumps with the space bar or the up arrow", async () => {
    const press = await play(createPlatformerContext());
    expect(await press([])).toEqual({ x: 0, y: 0, jump: false });
    expect(await press([Keys.ArrowLeft])).toEqual({ x: -1, y: 0, jump: false });
    expect(await press([Keys.ArrowRight, Keys.Space])).toEqual({ x: 1, y: 0, jump: true });
    expect(await press([Keys.ArrowUp])).toEqual({ x: 0, y: -1, jump: true });
    expect(await press([Keys.ArrowDown])).toEqual({ x: 0, y: 1, jump: false });
  });

  it("takes the keys of the game, and then the others do nothing", async () => {
    const press = await play(
      createPlatformerContext({
        left: Keys.A,
        right: Keys.D,
        up: Keys.W,
        down: Keys.S,
        jump: [Keys.J],
      }),
    );
    expect(await press([Keys.A, Keys.S])).toEqual({ x: -1, y: 1, jump: false });
    expect(await press([Keys.D, Keys.W])).toEqual({ x: 1, y: -1, jump: false });
    expect(await press([Keys.ArrowRight, Keys.ArrowUp])).toEqual({ x: 0, y: 0, jump: false });
    expect(await press([Keys.Space])).toEqual({ x: 0, y: 0, jump: false });
    expect(await press([Keys.J])).toEqual({ x: 0, y: 0, jump: true });
  });
});

describe("the actions of the kit", () => {
  it("are the ones that a game defines under the same names", async () => {
    const GameMove = defineAction("platformer:move", { type: "axis1d" });
    const GameJump = defineAction("platformer:jump", { type: "button" });
    const GameClimb = defineAction("platformer:climb", { type: "axis1d" });
    // The game reads what the context of the kit moves.
    const kit = await play(createPlatformerContext());
    expect(await kit([Keys.ArrowLeft, Keys.ArrowUp], GameMove, GameJump, GameClimb)).toEqual({
      x: -1,
      y: -1,
      jump: true,
    });
    // The kit reads what a context of the game moves.
    const bindings = [
      bind(GameJump, Keys.Enter),
      bind(GameMove, Composite({ negative: Keys.Q, positive: Keys.E })),
      bind(GameClimb, Composite({ negative: Keys.R, positive: Keys.F })),
    ];
    const game = await play(defineInputContext("game", { priority: 0, bindings }));
    expect(await game([Keys.Enter, Keys.E, Keys.F])).toEqual({ x: 1, y: 1, jump: true });
  });
});
