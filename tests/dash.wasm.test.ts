// The dash of the kit on the real WASM of physics2d.
import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import {
  Groups,
  useDash,
  useDoubleJump,
  usePlatformerMovement,
  useWallSlide,
} from "../src/index.js";
import type { DashSettings, PlatformerMove, PlatformerMovement } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import { AT_WALL, FLOOR, stage, untilGrounded, WALL } from "./support/stage.js";
import type { Stage } from "./support/stage.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** A button: `push()` presses it, and the next step that reads it hears the press. */
function button(): { push(): void; pressed(): boolean } {
  let down = false;
  return {
    push: () => void (down = true),
    pressed: () => {
      const was = down;
      down = false;
      return was;
    },
  };
}
type Dasher = Stage<PlatformerMove<DashSettings>> & { push(): void };

async function dasher(
  settings: Partial<DashSettings> = {},
  place: Parameters<typeof stage>[1] = {},
): Promise<Dasher> {
  const { push, pressed } = button();
  const game = await stage((movement) => useDash(movement, { pressed, ...settings }), place);
  return { ...game, push };
}
/** Presses the dash, and gives how far the hero went when it is over. */
async function dash({ world, hero, move, push }: Dasher): Promise<{ x: number; y: number }> {
  const from = world.at(hero.id);
  push();
  await world.advance(1);
  // physics2d applies the move of a step at the next one: the fall of the step before the press.
  const start = world.at(hero.id).y;
  for (let i = 0; i < 100 && move.active; i += 1) await world.advance(1);
  return { x: world.at(hero.id).x - from.x, y: world.at(hero.id).y - start };
}

describe("useDash", () => {
  it.each([30, 60, 100, 144])(
    "goes straight, `speed * time` far, at %i steps per second",
    async (physicsHz) => {
      const game = await dasher({}, { physicsHz });
      await game.world.advance(10);
      const { x, y } = await dash(game);
      expect(x).toBeCloseTo(108, 1);
      expect(y).toBeCloseTo(0);
      game.hero.hold.x = -1;
      await game.world.advance(Math.ceil(physicsHz * 0.4));
      game.hero.movement.teleport(0, FLOOR - 21);
      await untilGrounded(game);
      game.hero.hold.x = 0;
      await game.world.advance(2);
      expect((await dash(game)).x).toBeCloseTo(-108, 1);
    },
  );

  it.each([
    [30, 720, 1],
    [30, 6000, 1],
    [30, 6000, -1],
    [60, 6000, 1],
  ])(
    "passes no wall, even one of 2 units: at %i steps per second, speed %i, side %i",
    async (physicsHz, speed, side) => {
      const game = await dasher({ speed }, { physicsHz });
      const { hero, world } = game;
      await world.block({ x: side * 60, y: 0, w: 2, h: 1000, group: Groups.ground });
      hero.hold.x = side;
      await world.advance(1);
      const { x } = await dash(game);
      await world.advance(5);
      expect(Math.abs(x)).toBeGreaterThan(20);
      expect(Math.abs(world.at(hero.id).x)).toBeLessThanOrEqual(60 - 1 - HERO.w / 2);
    },
  );

  it("with the time scale at 0, does not move: not at a press, and not in a dash", async () => {
    const { world, hero, push, move } = await dasher();
    await world.advance(10);
    const pause = async (): Promise<void> => {
      const from = world.at(hero.id);
      world.engine.timeScale = 0;
      push();
      await world.advance(30);
      expect(world.at(hero.id)).toEqual(from);
      world.engine.timeScale = 1;
    };
    await pause();
    // The press of the pause was not read: the button of this test keeps it.
    const from = world.at(hero.id).x;
    await world.advance(5);
    expect(move.active).toBe(true);
    await pause();
    await world.advance(5);
    expect(world.at(hero.id).x - from).toBeCloseTo(108, 1);
  });

  it("goes once in the air, and again after a landing", async () => {
    const game = await dasher({ cooldown: 0 });
    await game.world.advance(5);
    expect((await dash(game)).x).toBeCloseTo(108, 1);
    expect((await dash(game)).x).toBeCloseTo(0);
    await untilGrounded(game);
    // From the ground as often as wanted, and once more past the ledge.
    expect((await dash(game)).x).toBeCloseTo(108, 1);
    expect((await dash(game)).x).toBeCloseTo(108, 1);
    game.hero.movement.teleport(0, 0);
    await game.world.advance(1);
    expect((await dash(game)).x).toBeCloseTo(108, 1);
    expect((await dash(game)).x).toBeCloseTo(0);
  });

  it("waits for `cooldown` from the start of the last one", async () => {
    const game = await dasher({ cooldown: 0.5 }, { y: FLOOR - 21 });
    await untilGrounded(game);
    game.push();
    await game.world.advance(29);
    expect((await dash(game)).x).toBeCloseTo(0);
    expect((await dash(game)).x).toBeCloseTo(108, 1);
  });

  it("a press in a dash does not make it longer", async () => {
    const game = await dasher({ cooldown: 0 }, { y: FLOOR - 21 });
    await untilGrounded(game);
    const from = game.world.at(game.hero.id).x;
    game.push();
    await game.world.advance(5);
    game.push();
    await game.world.advance(20);
    expect(game.world.at(game.hero.id).x - from).toBeCloseTo(108, 1);
  });

  it.each([
    [-1, -108],
    [0.5, 108],
    [0, 108],
  ])("with a `side` of %f, goes %i to the side", async (side, far) => {
    const { push, pressed } = button();
    const game = await stage((movement) => useDash(movement, { pressed, side: () => side }));
    expect((await dash({ ...game, push })).x).toBeCloseTo(far, 1);
  });

  it("with a `time` of 0, there is no dash", async () => {
    const { world, move, hero, push } = await dasher({ time: 0 });
    push();
    await world.advance(1);
    expect([move.active, { ...hero.movement.velocity }]).toEqual([false, { x: 0, y: 25 }]);
  });

  it("two heroes: the dash of one does not move the other", async () => {
    const { world, hero, push } = await dasher();
    const other = button();
    const moves: PlatformerMove<DashSettings>[] = [];
    const second = await spawnHero(world, 0, 200, {}, (movement) =>
      moves.push(useDash(movement, { pressed: other.pressed })),
    );
    push();
    await world.advance(3);
    expect([hero.movement.velocity.x, second.movement.velocity.x]).toEqual([720, 0]);
    other.push();
    await world.advance(8);
    expect([hero.movement.velocity.x, second.movement.velocity.x]).toEqual([0, 720]);
  });

  it("reads its settings at each dash", async () => {
    const game = await dasher({ cooldown: 0 }, { y: FLOOR - 21 });
    await untilGrounded(game);
    expect((await dash(game)).x).toBeCloseTo(108, 1);
    Object.assign(game.move.settings, { speed: 300, time: 0.2, cooldown: 5 });
    expect((await dash(game)).x).toBeCloseTo(60, 1);
    expect((await dash(game)).x).toBeCloseTo(0);
  });

  it.each<[string, (movement: PlatformerMovement) => void, { x: number; y: number }]>([
    ["a hit", ({ launch }) => launch({ x: -300, y: -300 }), { x: -300, y: -275 }],
    ["a spring", ({ launch }) => launch({ y: -900 }), { x: 0, y: -875 }],
    ["a teleport", ({ teleport }) => teleport(0, 0), { x: 0, y: 50 }],
  ])("%s ends it", async (_what, act, velocity) => {
    const { world, hero, move, push } = await dasher();
    await world.advance(5);
    push();
    await world.advance(3);
    expect(move.active).toBe(true);
    act(hero.movement);
    await world.advance(2);
    expect(move.active).toBe(false);
    expect(hero.movement.velocity).toEqual(velocity);
  });

  it("a rule of the game that takes a step ends it: it does not go on after", async () => {
    const { world, hero, move, push } = await dasher();
    let stunned = false;
    hero.movement.takeOver(({ velocity }) => {
      if (stunned) velocity.x = 720;
      return stunned;
    });
    push();
    await world.advance(3);
    stunned = true;
    await world.advance(1);
    expect(move.active).toBe(false);
    stunned = false;
    await world.advance(1);
    expect([move.active, hero.movement.velocity.x]).toEqual([false, 0]);
  });

  it("from a pool, the hero comes back with its dash, and not in the middle of one", async () => {
    const world = await openWorld();
    const { push, pressed } = button();
    let movement: PlatformerMovement | undefined;
    let move: PlatformerMove<DashSettings> | undefined;
    const Hero = defineActor("test:pooled-dasher", () => {
      movement = usePlatformerMovement({
        intent: () => ({ x: 0, jumpPressed: false, jumpHeld: false }),
      });
      move = useDash(movement, { pressed });
      useBoxCollider({ ...HERO, group: Groups.hero });
      return {};
    });
    await world.engine.use(Hero.plugin);
    const Heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(Heroes.plugin);
    const pool = world.engine.run(() => useActorPool(Heroes));
    for (const _life of [1, 2]) {
      const id = pool.acquire({ at: [0, 0] });
      await world.advance(1);
      expect(movement?.velocity.x).toBe(0);
      push();
      await world.advance(2);
      expect([movement?.velocity.x, move?.active]).toEqual([720, true]);
      if (id !== null) pool.release(id);
      await world.advance(1);
      expect(move?.active).toBe(false);
    }
  });

  it.each([
    [-5, "rule"],
    [-15, "dash"],
  ])("a rule of the game at %i: the %s has the step", async (priority, first) => {
    const { world, hero, push } = await dasher();
    hero.movement.takeOver(({ velocity }) => {
      Object.assign(velocity, { x: 0, y: 10 });
      return true;
    }, priority);
    await world.advance(2);
    push();
    await world.advance(1);
    expect(hero.movement.velocity.x).toBe(first === "dash" ? 720 : 0);
  });
});

describe("the dash, the double jump and the wall slide on one hero", () => {
  it.each(["dash first", "dash last"])(
    "%s: it starts on a wall too, and a jump pressed in it starts at its end, from the wall",
    async (order) => {
      const { push, pressed } = button();
      const game = await stage(
        (movement) => {
          if (order === "dash first") useDash(movement, { pressed });
          useDoubleJump(movement);
          const slide = useWallSlide(movement);
          if (order === "dash last") useDash(movement, { pressed });
          return slide;
        },
        { x: AT_WALL - 5 },
      );
      const { hero, world, move, jumps } = game;
      await world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
      hero.hold.x = 1;
      await world.advance(20);
      expect(move.active).toBe(true);
      push();
      await world.advance(1);
      expect([move.active, { ...hero.movement.velocity }]).toEqual([false, { x: 720, y: 0 }]);
      await world.advance(4);
      hero.hold.jump = true;
      await world.advance(4);
      expect([jumps, hero.movement.velocity.x]).toEqual([[], 720]);
      await world.advance(1);
      expect([jumps, hero.movement.velocity.x]).toEqual([["air"], -300]);
    },
  );

  it.each([
    ["into the wall, as the hero faces it", false, 1, 0],
    ["away from it, with a `side`", true, 1, -108],
    ["away from it, with a `side` and a player who turns away at the press", true, -1, -108],
  ])("a dash in a slide goes %s", async (_way, away, stick, far) => {
    const { push, pressed } = button();
    const game = await stage(
      (movement) => {
        const slide = useWallSlide(movement);
        const side = (): number => (slide.active ? -movement.velocity.x : movement.facing);
        useDash(movement, away ? { pressed, side } : { pressed });
        return slide;
      },
      { x: AT_WALL - 5 },
    );
    const { hero, world, move } = game;
    await world.block({ x: WALL + 20, y: 0, w: 40, h: 2000, group: Groups.ground });
    hero.hold.x = 1;
    await world.advance(20);
    expect(move.active).toBe(true);
    const from = world.at(hero.id).x;
    hero.hold.x = stick;
    push();
    await world.advance(9);
    hero.hold.x = 0;
    await world.advance(1);
    expect(world.at(hero.id).x - from).toBeCloseTo(far, 1);
  });
});
