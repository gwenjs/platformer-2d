// @vitest-environment jsdom
// The pictures of the ready actors, with the looks of `@gwenjs/sprite` and a renderer that records.
import { InputPlugin, Keys } from "@gwenjs/input";
import { defineActor } from "#gwen/actor";
import { defineScene, useScenes, useSystem } from "#gwen/scene";
import { defineSystem, onUpdate } from "#gwen/system";
import { startScenes } from "@gwenjs/core/testing";
import { useGravity } from "@gwenjs/physics2d";
import { defineSheet, image, sprite } from "@gwenjs/sprite";
import { afterEach, describe, expect, it } from "vitest";
import { Block, Coin, Enemy, Platform, RespawnPoint } from "../src/actors.js";
import { createPlatformerContext } from "../src/controls.js";
import { useCoin, usePlatformerLevel } from "../src/index.js";
import type { LookSubject, PlatformerLevel } from "../src/index.js";
import { useActorLook, usePlatformerLooks } from "../src/looks.js";
import type { PlatformerLooks } from "../src/looks.js";
import { Hero } from "../src/player.js";
import { drawn, loads } from "./support/renderer.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(async () => {
  await closeWorlds();
  loads.urls.length = 0;
  loads.load = () => Promise.resolve();
});

/** One cell for each clip: the cell says what the hero does. */
const CELLS = ["idle", "run", "jump", "fall"];
const knight = defineSheet({
  image: "/knight.png",
  frame: [20, 20],
  columns: 4,
  w: 40,
  h: 40,
  clips: {
    idle: { frames: [0] },
    run: { frames: [1] },
    jump: { frames: [2] },
    fall: { frames: [3] },
  },
});
const gold = defineSheet({
  image: "/coin.png",
  frame: [15, 15],
  columns: 4,
  clips: { idle: { frames: [0, 1, 2, 3], fps: 60 } },
});

const LEVEL = {
  hero: { at: [0, 279] },
  blocks: [
    { at: [0, 320], w: 1000, h: 40 },
    { at: [-200, 100], w: 64, h: 32, name: "exit" },
  ],
  platforms: [{ at: [300, 150], w: 120, h: 20, from: 300, to: 400, speed: 60 }],
  enemies: [{ at: [400, 280], from: 390, to: 410, speed: -60 }],
  coins: [[200, 100]],
} satisfies PlatformerLevel;

/** A game whose scenes have the same level, each with its own calls of `usePlatformerLooks`. */
async function play(
  scenes: Readonly<Record<string, readonly PlatformerLooks[]>>,
  level: PlatformerLevel = LEVEL,
  coin = Coin,
) {
  const world = await openWorld();
  const eventTarget = new EventTarget();
  await world.engine.use(
    InputPlugin({ contexts: { "platformer:controls": createPlatformerContext() }, eventTarget }),
  );
  const actors = {
    hero: Hero,
    block: Block,
    platform: Platform,
    enemy: Enemy,
    coin,
    respawn: RespawnPoint,
    gravity: useGravity,
  };
  await startScenes(
    world.engine,
    (registry) => {
      for (const [name, calls] of Object.entries(scenes))
        registry.register(
          defineScene(name, () => {
            usePlatformerLevel(level, actors);
            for (const looks of calls) usePlatformerLooks(looks);
          }),
        );
    },
    Object.keys(scenes)[0],
  );
  await world.advance(1);
  const stack = world.engine.run(() => useScenes());
  return {
    world,
    go: (name: string) => stack.replace(name),
    key: (type: "keydown" | "keyup", code: string) =>
      void eventTarget.dispatchEvent(new KeyboardEvent(type, { code })),
  };
}
/** What each actor shows, in the order of the level: 2 blocks, platform, coin, enemy, hero. */
const pictures = () => drawn().map(({ look }) => look.image?.url ?? look.color);

describe("the pictures of the ready actors", () => {
  it("hero: sprite(knight) shows idle, run, jump and fall, and turns with the hero", async () => {
    const { world, key } = await play({ Level: [{ hero: sprite(knight) }] });
    const seen: string[] = [];
    /** Runs some steps, and adds what the picture shows each time it changes. */
    const run = async (steps: number): Promise<void> => {
      for (let i = 0; i < steps; i += 1) {
        await world.advance(1);
        const look = drawn().at(-1)?.look;
        const clip = CELLS[(look?.frame?.[0] ?? -20) / 20];
        const shown = `${clip} ${look?.flipX === true ? "left" : "right"}`;
        if (seen.at(-1) !== shown) seen.push(shown);
      }
    };
    await run(10);
    key("keydown", Keys.ArrowRight);
    await run(20);
    key("keydown", Keys.Space);
    await run(60);
    key("keyup", Keys.Space);
    key("keyup", Keys.ArrowRight);
    key("keydown", Keys.ArrowLeft);
    await run(20);
    expect(seen).toEqual([
      "idle right",
      "run right",
      "jump right",
      "fall right",
      "run right",
      "run left",
    ]);
    expect(drawn().at(-1)?.look).toMatchObject({ w: 40, h: 40, image: { url: "/knight.png" } });
  });

  it("each actor has its picture, of its size", async () => {
    const { world } = await play({
      Level: [
        {
          block: image("/brick.png", { repeat: [16, 16] }),
          platform: image("/plank.png"),
          enemy: image("/slime.png"),
          coin: sprite(gold),
        },
      ],
    });
    expect(drawn().map(({ look: { image: of, w, h } }) => [of?.url, w, h])).toEqual([
      ["/brick.png", 1000, 40],
      ["/brick.png", 64, 32],
      ["/plank.png", 120, 20],
      ["/coin.png", undefined, undefined],
      ["/slime.png", 40, 40],
      // The hero has no look: it is still a box.
      [undefined, 20, 40],
    ]);
    // The size of a brick is the same in a wall of any size.
    expect(drawn().flatMap(({ look }) => (look.repeat ? [look.repeat] : []))).toEqual([
      [16, 16],
      [16, 16],
    ]);
    const cell = drawn()[3]?.look.frame?.[0];
    await world.advance(1);
    expect(drawn()[3]?.look.frame?.[0]).not.toBe(cell);
  });

  it("a look written by hand is a function that gets what the actor does", async () => {
    const subjects: LookSubject[] = [];
    const sides: number[] = [];
    const mine = (subject: LookSubject): void => {
      subjects.push(subject);
      sides.push(subject.facing);
    };
    const { world } = await play({
      Level: [{ hero: mine, block: mine, platform: mine, enemy: mine, coin: mine }],
    });
    const now = () => subjects.map(({ state, facing, w, h }) => [state, facing, w, h]);
    expect(now()).toEqual([
      ["idle", 1, 1000, 40],
      ["idle", 1, 64, 32],
      ["idle", 1, 120, 20],
      ["idle", 1, 30, 30],
      // It starts to the left.
      ["walk", -1, 40, 40],
      ["idle", 1, 20, 40],
    ]);
    expect(drawn()).toEqual([]);
    await world.advance(15);
    // The enemy has its side when it is made: no frame shows it backwards.
    expect(sides).toEqual([1, 1, 1, 1, -1, 1]);
    // It came back from its left end.
    expect(now()[4]).toEqual(["walk", 1, 40, 40]);
  });

  it("an enemy that goes up and down looks to the right", async () => {
    const seen = new Set<number>();
    const enemy = { at: [400, 280], from: 200, to: 290, speed: -60, vertical: true };
    const level = { ...LEVEL, enemies: [enemy] };
    let read = (): number => 0;
    const { world } = await play(
      { Level: [{ enemy: (subject) => void (read = () => subject.facing) }] },
      level,
    );
    for (let i = 0; i < 100; i += 1) {
      seen.add(read());
      await world.advance(1);
    }
    expect([...seen]).toEqual([1]);
  });

  it("the looks of two calls add up, and the last one wins", async () => {
    await play({
      Level: [{ coin: image("/a.png"), enemy: image("/b.png") }, { enemy: image("/c.png") }],
    });
    expect(pictures().slice(3)).toEqual(["/a.png", "/c.png", "#2a9d8f"]);
  });
});

describe("an actor of the game", () => {
  const size = { w: 24, h: 24 };
  const Gem = defineActor("gem", () => {
    useCoin(size);
    useActorLook("coin", { ...size, state: "idle", facing: 1 }, { color: "#118ab2", round: true });
  });

  it("takes the picture that the scene gives, and is a box when it gives none", async () => {
    const { world, go } = await play(
      { One: [{ coin: image("/gem.png") }], Two: [{ hero: sprite(knight) }] },
      LEVEL,
      Gem,
    );
    expect(drawn()[3]?.look).toMatchObject({ ...size, image: { url: "/gem.png" } });
    await go("Two");
    await world.advance(1);
    expect(drawn()[3]?.look).toEqual({ ...size, color: "#118ab2", round: true });
  });

  it("out of an actor, the error names the call", async () => {
    const { engine } = await openWorld();
    const refused = expect.objectContaining({
      code: "CORE:OUTSIDE_ACTOR_CONTEXT",
      message: expect.stringContaining("useActorLook"),
    });
    const call = (): void =>
      useActorLook("coin", { ...size, state: "idle", facing: 1 }, { color: "#118ab2" });
    const Late = defineSystem("late", () => expect(call).toThrow(refused));
    const Level = defineScene("Level", () => {
      usePlatformerLooks({ coin: () => expect.fail("it draws nothing here") });
      expect(call).toThrow(refused);
      useSystem(Late());
    });
    expect(() => engine.run(call)).toThrow(refused);
    await startScenes(engine, (registry) => registry.register(Level), "Level");
    expect.assertions(3);
  });
});

describe("the load of the pictures", () => {
  it("a level starts when its pictures are there, and each one loads once", async () => {
    let arrive = (): void => undefined;
    const pictures = new Promise<void>((done) => (arrive = done));
    loads.load = () => pictures;
    const playing = play({
      Level: [{ hero: sprite(knight), coin: image("/a.png"), enemy: image("/a.png") }],
    });
    await expect.poll(() => loads.urls).toEqual(["/knight.png", "/a.png"]);
    expect(drawn()).toEqual([]);
    arrive();
    await playing;
    expect(drawn()).toHaveLength(6);
  });

  it("two calls load once what the scene shows, and not a look that is replaced", async () => {
    await play({
      Level: [
        { coin: image("/same.png"), enemy: image("/shared.png") },
        { block: image("/same.png"), enemy: image("/level.png") },
      ],
    });
    expect(loads.urls).toEqual(["/same.png", "/level.png"]);
  });

  it("the pictures of another level do not load before it, and are not its own", async () => {
    const { world, go } = await play({
      One: [{ coin: image("/one.png") }],
      Two: [{ coin: image("/two.png") }],
      Three: [],
    });
    expect(loads.urls).toEqual(["/one.png"]);
    expect(pictures()[3]).toBe("/one.png");
    await go("Two");
    await world.advance(1);
    expect(loads.urls).toEqual(["/one.png", "/two.png"]);
    expect(pictures()[3]).toBe("/two.png");
    await go("Three");
    await world.advance(1);
    expect(loads.urls).toHaveLength(2);
    expect(pictures()[3]).toBe("#ffd166");
  });

  it("a picture that does not load stops the level, with its error", async () => {
    const lost = new Error("no such picture");
    loads.load = () => Promise.reject(lost);
    await expect(play({ Level: [{ hero: sprite(knight) }] })).rejects.toMatchObject({
      code: "CORE:SCENE_PRELOAD_FAILED",
      cause: lost,
    });
    expect(drawn()).toEqual([]);
  });

  /** The error of a call that is not in the factory of a scene. */
  const refused = expect.objectContaining({
    code: "CORE:OUTSIDE_SCENE_CONTEXT",
    message: expect.stringContaining("usePlatformerLooks"),
  });

  it("outside a scene, and in an actor, the error names the call", async () => {
    const world = await openWorld();
    const call = (): void => usePlatformerLooks({});
    expect(() => world.engine.run(call)).toThrow(refused);
    await world.spawn(0, 0, () => expect(call).toThrow(refused));
    expect.assertions(2);
  });

  it("a call in a system of the scene is refused: its looks would draw nothing", async () => {
    const { engine } = await openWorld();
    const Late = defineSystem("late", () => usePlatformerLooks({ coin: image("/system.png") }));
    const Level = defineScene("Level", () => {
      expect(() => useSystem(Late())).toThrow(refused);
    });
    await startScenes(engine, (registry) => registry.register(Level), "Level");
    expect(loads.urls).toEqual([]);
    expect.assertions(2);
  });

  it.each([
    ["with looks", [{ hero: sprite(knight) }]],
    ["with none", []],
  ])("a call in a scene %s that already plays is refused", async (_name, first) => {
    const world = await openWorld();
    const errors: unknown[] = [];
    const Level = defineScene("Level", () => {
      for (const looks of first) usePlatformerLooks(looks);
      onUpdate(() => {
        try {
          usePlatformerLooks({ coin: image("/late.png") });
        } catch (error) {
          errors.push(error);
        }
      });
    });
    await startScenes(world.engine, (registry) => registry.register(Level), "Level");
    await world.advance(1);
    expect(errors).toEqual([refused]);
  });
});
