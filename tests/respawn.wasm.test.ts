// Where a hero comes back, on the real WASM of physics2d: with a level, and in a game with none.
import { defineActor, defineActorPool, useActorPool, useEntityId } from "#gwen/actor";
import { defineScene, useSystem } from "#gwen/scene";
import { useHook } from "#gwen/core";
import { defineStore, useStore } from "#gwen/store";
import { defineSystem } from "#gwen/system";
import { hotReplaceActor, startScenes } from "@gwenjs/core/testing";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { RespawnPoint } from "../src/actors.js";
import {
  Groups,
  useDash,
  usePlatformerMovement,
  useRespawnPoint,
  useWallSlide,
} from "../src/index.js";
import type { HeroProps, PlatformerLevel, PlatformerMovement } from "../src/index.js";
import { usePlatformerLooks } from "../src/looks.js";
import type { PlatformerLooks } from "../src/looks.js";
import { useRespawns } from "../src/respawn.js";
import { HERO, spawnHero } from "./support/hero.js";
import { enterLevel, levelActors } from "./support/level.js";
import { drawn } from "./support/renderer.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;
const LEVEL = {
  hero: { at: [0, STANDING] },
  blocks: [{ at: [0, FLOOR + 20], w: 4000, h: 40 }],
  respawns: [{ at: [200, STANDING] }, { at: [400, STANDING], w: 20, h: 40 }],
} satisfies PlatformerLevel;

/** A level with the respawn points of the kit. */
async function play(before?: () => void) {
  const world = await openWorld();
  const { hold, movements, hero, block } = levelActors();
  const heard: [name: string, ...ids: EntityId[]][] = [];
  world.engine.hooks.hook(
    "platformer:respawn-point",
    (...ids) => void heard.push(["point", ...ids]),
  );
  world.engine.hooks.hook("platformer:respawn", (...ids) => void heard.push(["respawn", ...ids]));
  const actors = { hero: hero.actor, block: block.actor, respawn: RespawnPoint };
  const go = await enterLevel(world, LEVEL, actors, before && { before });
  const [movement] = movements;
  const id = hero.made[0]?.id;
  if (movement === undefined || id === undefined) throw new Error("no hero");
  const x = () => Math.round(world.at(id).x);
  return {
    world,
    go,
    hold,
    movement,
    heard,
    id,
    x,
    async runTo(there: number) {
      const side = Math.sign(there - x());
      hold.x = side;
      for (let i = 0; i < 200 && (there - x()) * side > 0; i += 1) await world.advance(1);
      hold.x = 0;
      await world.advance(1);
    },
    async respawn() {
      movement.respawn();
      await world.advance(1);
      return x();
    },
  };
}

describe("a hero that comes back", () => {
  it("is at the start of its level, when it touched no respawn point", async () => {
    const { runTo, respawn } = await play();
    // The zone of the first one begins at 180, and the hero is 20 wide.
    await runTo(160);
    expect(await respawn()).toBe(0);
  });

  it("is at the last one it touched, the first one again too", async () => {
    const { runTo, respawn, heard, id } = await play();
    await runTo(500);
    expect(await respawn()).toBe(400);
    await runTo(200);
    await runTo(300);
    expect(await respawn()).toBe(200);
    const [first, second] = drawn().map((point) => point.id);
    expect(heard).toEqual([
      ["point", first, id],
      ["point", second, id],
      ["respawn", id],
      ["point", second, id],
      ["point", first, id],
      ["respawn", id],
      ["point", first, id],
    ]);
  });

  it("does not go on with what it did: no speed, no dash and no jump", async () => {
    const world = await openWorld();
    await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
    let press = false;
    let dash: { readonly active: boolean } | undefined;
    const add = (movement: PlatformerMovement) =>
      void (dash = useDash(movement, { pressed: () => press, time: 1 }));
    const { id, movement, hold } = await spawnHero(world, 0, STANDING, {}, add);
    await world.advance(5);
    const start = world.at(id);
    press = true;
    hold.jump = true;
    await world.advance(10);
    expect(dash?.active).toBe(true);
    expect(world.at(id).x).toBeGreaterThan(80);
    press = false;
    movement.respawn();
    expect(movement.velocity).toEqual({ x: 0, y: 0 });
    // The jump is still held.
    await world.advance(10);
    expect(dash?.active).toBe(false);
    expect(world.at(id)).toEqual(start);
    // In a jump too.
    hold.jump = false;
    await world.advance(1);
    hold.jump = true;
    await world.advance(5);
    expect(world.at(id).y).toBeLessThan(start.y - 20);
    movement.respawn();
    await world.advance(5);
    expect(world.at(id).y).toBeCloseTo(start.y, 0);
  });

  it("does not slide on the wall that it left", async () => {
    const world = await openWorld();
    await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
    await world.block({ x: 100, y: 0, w: 40, h: 560, group: Groups.ground });
    let slide: { readonly active: boolean } | undefined;
    const add = (movement: PlatformerMovement) => void (slide = useWallSlide(movement));
    const { id, movement, hold } = await spawnHero(world, 0, STANDING, {}, add);
    await world.advance(5);
    const start = world.at(id);
    Object.assign(hold, { x: 1, jump: true });
    for (let i = 0; i < 90 && !slide?.active; i += 1) await world.advance(1);
    expect(slide?.active).toBe(true);
    Object.assign(hold, { x: 0, jump: false });
    movement.respawn();
    await world.advance(1);
    expect(slide?.active).toBe(false);
    // A jump now is one of the floor, not one of the wall: it goes straight up.
    hold.jump = true;
    await world.advance(5);
    expect(world.at(id).x).toBeCloseTo(start.x, 1);
    expect(world.at(id).y).toBeLessThan(start.y - 20);
  });

  it("leaves nothing in the kit when it leaves with its scene", async () => {
    const { world, go } = await play();
    const heroes = () => world.engine.run(() => useRespawns().size);
    expect(heroes()).toBe(1);
    await go("Other");
    expect(heroes()).toBe(0);
  });

  it.each(["its scene", "the game"])("does nothing once %s took it away", async (who) => {
    const { world, go, movement, heard, id } = await play();
    if (who === "the game") world.engine.destroyEntity(id);
    else await go("Other");
    await world.advance(1);
    // A timer of the game that was set before.
    movement.respawn();
    expect(heard).toEqual([]);
  });

  it.each([
    [100, 0],
    [300, 200],
  ])("after a save of its own file at %i, goes back to %i", async (stop, start) => {
    const world = await openWorld();
    const { block } = levelActors();
    const made: { readonly id: EntityId; readonly movement: PlatformerMovement }[] = [];
    let side = 1;
    const heroOf = (run: number) =>
      defineActor("test:edited-hero", (_props: HeroProps) => {
        const intent = () => ({ x: side, jumpPressed: false, jumpHeld: false });
        made.push({ id: useEntityId("test"), movement: usePlatformerMovement({ run, intent }) });
        useBoxCollider({ ...HERO, group: Groups.hero });
      });
    const hero = heroOf(240);
    await enterLevel(world, LEVEL, { hero, block: block.actor, respawn: RespawnPoint });
    const [{ id } = { id: undefined }] = made;
    if (id === undefined) throw new Error("no hero");
    const x = () => Math.round(world.at(id).x);
    for (let i = 0; i < 200 && x() < stop; i += 1) await world.advance(1);
    side = 0;
    await world.advance(1);
    await hotReplaceActor(hero, heroOf(100));
    await world.advance(2);
    expect(made.map((hero) => hero.id)).toEqual([id, id]);
    expect(x()).toBeGreaterThan(stop - 1);
    made[1]?.movement.respawn();
    await world.advance(1);
    expect(x()).toBe(start);
  });

  it("takes a life of the game", async () => {
    const Run = defineStore("run", () => ({ lives: 3 }));
    const Lives = defineSystem("lives", () => {
      const run = useStore(Run);
      useHook("platformer:respawn", () => {
        run.lives -= 1;
      });
    });
    const { world, respawn } = await play(() => useSystem(Lives()));
    await respawn();
    expect(world.engine.run(() => useStore(Run)).lives).toBe(2);
  });
});

it("a hero of a pool forgets the point of its life before", async () => {
  const world = await openWorld();
  const movements: PlatformerMovement[] = [];
  const Hero = defineActor("test:pooled-hero", () => {
    movements.push(
      usePlatformerMovement({ intent: () => ({ x: 0, jumpPressed: false, jumpHeld: false }) }),
    );
    useBoxCollider({ ...HERO, group: Groups.hero });
  });
  const Heroes = defineActorPool(Hero, { size: 1 });
  let pool: ReturnType<typeof useActorPool<void, void>> | undefined;
  const scene = defineScene("Level", () => {
    pool = useActorPool(Heroes);
  });
  await startScenes(world.engine, (registry) => registry.register(scene), "Level");
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  await world.spawn(200, STANDING, () => useRespawnPoint({ w: 40, h: 60 }));
  const life = async (at: number): Promise<number> => {
    const hero = pool?.acquire({ at: [at, STANDING] });
    const [movement] = movements;
    if (!hero || !movement) throw new Error("no hero");
    await world.advance(3);
    movement.teleport(600, STANDING);
    await world.advance(2);
    movement.respawn();
    await world.advance(1);
    const { x } = world.at(hero);
    pool?.release(hero);
    await world.advance(1);
    return Math.round(x);
  };
  expect(await life(200)).toBe(200);
  expect(await life(-100)).toBe(-100);
});

it("a point of a pool that comes back on the hero counts again", async () => {
  const world = await openWorld();
  const Point = defineActor("test:pooled-point", () => useRespawnPoint({ w: 40, h: 60 }));
  let pool: ReturnType<typeof useActorPool<void, void>> | undefined;
  const scene = defineScene("Level", () => {
    pool = useActorPool(defineActorPool(Point, { size: 1 }));
  });
  await startScenes(world.engine, (registry) => registry.register(scene), "Level");
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  const { id, movement } = await spawnHero(world, 0, STANDING);
  for (const x of [-5, 5]) {
    const point = pool?.acquire({ at: [x, STANDING] });
    if (!point) throw new Error("no point");
    await world.advance(3);
    pool?.release(point);
    await world.advance(1);
  }
  movement.respawn();
  await world.advance(1);
  expect(world.at(id).x).toBe(5);
});

describe("the ready RespawnPoint", () => {
  async function put(looks: PlatformerLooks = {}) {
    const world = await openWorld();
    const { hero, block } = levelActors();
    await enterLevel(
      world,
      LEVEL,
      { hero: hero.actor, block: block.actor, respawn: RespawnPoint },
      { before: () => usePlatformerLooks(looks) },
    );
    await world.advance(1);
  }

  it("is a box of its size: 40 by 60, or the one of the level", async () => {
    await put();
    expect(drawn()).toMatchObject([
      { x: 200, y: STANDING, look: { w: 40, h: 60, color: "#90be6d" } },
      { x: 400, y: STANDING, look: { w: 20, h: 40, color: "#90be6d" } },
    ]);
  });

  it("has the look of its scene", async () => {
    const seen: unknown[] = [];
    await put({ respawn: ({ w, h, state }) => void seen.push({ w, h, state }) });
    expect(seen).toEqual([
      { w: 40, h: 60, state: "idle" },
      { w: 20, h: 40, state: "idle" },
    ]);
    expect(drawn()).toEqual([]);
  });
});
