// A door alone, that a game wrote: when it tells that a hero goes through.
import { defineActor, defineActorPool, useActor, useActorPool } from "#gwen/actor";
import { useHook } from "#gwen/core";
import { defineScene, onEnter, useScenes } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { Block, Door } from "../src/actors.js";
import { Groups, usePlatformerLevel } from "../src/index.js";
import { usePlatformerLooks } from "../src/looks.js";
import type { PlatformerLooks } from "../src/looks.js";
import { useDoor } from "../src/world.js";
import { HERO, spawnHero } from "./support/hero.js";
import { levelActors } from "./support/level.js";
import { drawn } from "./support/renderer.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2 - 1;
const size = { w: 40, h: 60 };

async function stage() {
  const world = await openWorld();
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  const heard: [door: EntityId, hero: EntityId][] = [];
  world.engine.hooks.hook("platformer:door", (...ids) => void heard.push(ids));
  return { world, heard };
}

it("tells each visit of a hero once", async () => {
  const { world, heard } = await stage();
  const door = await world.spawn(200, 270, () => useDoor(size));
  const hero = await spawnHero(world, 0, STANDING);
  await world.advance(10);
  expect(heard).toEqual([]);
  hero.movement.teleport(200, STANDING);
  await world.advance(30);
  expect(heard).toEqual([[door, hero.id]]);
  hero.movement.teleport(0, STANDING);
  await world.advance(5);
  hero.movement.teleport(200, STANDING);
  await world.advance(5);
  expect(heard).toEqual([
    [door, hero.id],
    [door, hero.id],
  ]);
});

it("`when` is asked at each step while the hero is there: the door opens each time it turns true", async () => {
  const { world, heard } = await stage();
  const asked: EntityId[] = [];
  let button = false;
  await world.spawn(200, 270, () =>
    useDoor({
      ...size,
      when: (hero) => {
        asked.push(hero);
        return button;
      },
    }),
  );
  const hero = await spawnHero(world, 0, STANDING);
  await world.advance(5);
  expect(asked).toEqual([]);
  hero.movement.teleport(200, STANDING);
  await world.advance(10);
  expect(new Set(asked)).toEqual(new Set([hero.id]));
  expect(heard).toEqual([]);
  const seen: number[] = [];
  for (const down of [true, true, false, true]) {
    button = down;
    await world.advance(1);
    seen.push(heard.length);
  }
  expect(seen).toEqual([1, 1, 1, 2]);
});

it("two heroes: the door asks for each one, and opens to each one", async () => {
  const { world, heard } = await stage();
  const keys = new Set<EntityId>();
  const door = await world.spawn(200, 270, () => {
    useDoor({ ...size, when: (hero) => keys.has(hero) });
  });
  const [one, two] = [await spawnHero(world, 0, STANDING), await spawnHero(world, 60, STANDING)];
  await world.advance(5);
  keys.add(two.id);
  one.movement.teleport(195, STANDING);
  two.movement.teleport(205, STANDING);
  await world.advance(5);
  expect(heard).toEqual([[door, two.id]]);
  keys.add(one.id);
  await world.advance(5);
  expect(heard).toEqual([
    [door, two.id],
    [door, one.id],
  ]);
});

it("a hero that arrives in a door is not sent back: it leaves the door first", async () => {
  const { world, heard } = await stage();
  await world.spawn(0, 270, () => useDoor(size));
  const hero = await spawnHero(world, 0, STANDING);
  await world.advance(30);
  expect(heard).toEqual([]);
  hero.movement.teleport(100, STANDING);
  await world.advance(5);
  hero.movement.teleport(0, STANDING);
  await world.advance(5);
  expect(heard).toHaveLength(1);
});

it("a hero that arrives in a closed door goes through it when it opens: a button", async () => {
  const { world, heard } = await stage();
  let button = false;
  await world.spawn(0, 270, () => useDoor({ ...size, when: () => button }));
  await spawnHero(world, 0, STANDING);
  await world.advance(10);
  expect(heard).toEqual([]);
  button = true;
  await world.advance(3);
  expect(heard).toHaveLength(1);
});

it("a crate goes through no door", async () => {
  const { world, heard } = await stage();
  await world.spawn(0, 270, () => useDoor(size));
  await world.spawn(0, 200, () => {
    useDynamicBody();
    useBoxCollider({ w: 40, h: 40 });
  });
  await world.advance(60);
  expect(heard).toEqual([]);
});

it("a crate in the door does not make it taller: the hero just above goes through nothing", async () => {
  const { world, heard } = await stage();
  await world.spawn(0, 270, () => useDoor(size));
  await world.spawn(0, 275, () => {
    useDynamicBody();
    useBoxCollider({ w: 30, h: 40 });
  });
  // The top of the door is at 240, and the feet of the hero at 238.
  await world.block({ x: 0, y: 243, w: 40, h: 10, group: Groups.ground });
  const hero = await spawnHero(world, 0, 238 - HERO.h / 2 - 1);
  await world.advance(30);
  expect(heard).toEqual([]);
  hero.movement.teleport(30, STANDING);
  await world.advance(5);
  expect(heard).toHaveLength(1);
});

it("a door of a pool opens in each of its lives", async () => {
  const { world, heard } = await stage();
  const Door = defineActor("test:pooled-door", () => {
    useDoor(size);
    return {};
  });
  await world.engine.use(Door.plugin);
  const Doors = defineActorPool(Door, { size: 1 });
  await world.engine.use(Doors.plugin);
  const pool = world.engine.run(() => useActorPool(Doors));
  const hero = await spawnHero(world, 0, STANDING);
  for (const life of [1, 2]) {
    // The hero is there in each life: it has just arrived.
    const door = pool.acquire({ at: [0, 270] });
    if (door === null) throw new Error("the pool is empty");
    await world.advance(5);
    expect(heard).toHaveLength(life - 1);
    hero.movement.teleport(100, STANDING);
    await world.advance(5);
    hero.movement.teleport(0, STANDING);
    await world.advance(5);
    expect(heard).toHaveLength(life);
    // The door ends with nobody in it: its next life begins with nothing of this one.
    hero.movement.teleport(100, STANDING);
    await world.advance(5);
    pool.release(door);
    await world.advance(1);
    hero.movement.teleport(0, STANDING);
    await world.advance(1);
  }
});

it("the scene of the page: the hero is in front of the door, and goes to the next scene", async () => {
  const world = await openWorld();
  const { hold, hero } = levelActors();
  const level = { hero: { at: [0, STANDING] }, blocks: [{ at: [0, 320], w: 1000, h: 40 }] };
  const Cave = defineScene("Cave", () => {
    const scenes = useScenes();
    const door = useActor(Door);
    onEnter(() => void door.spawn({ w: 40, h: 60 }, { at: [60, 270] }));
    usePlatformerLevel(level, { hero: hero.actor, block: Block });
    useHook("platformer:door", () => void scenes.replace("Forest"));
  });
  const Forest = defineScene("Forest", () => undefined);
  await startScenes(
    world.engine,
    (registry) => {
      registry.register(Cave);
      registry.register(Forest);
    },
    "Cave",
  );
  expect(drawn().map(({ look }) => look.w)).toEqual([40, 1000]);
  const scenes = world.engine.run(() => useScenes());
  hold.x = 1;
  await world.advance(5);
  expect(scenes.current).toBe("Cave");
  await world.advance(25);
  expect(scenes.current).toBe("Forest");
});

it("two scenes with a door at the same place: the hero goes there, and is not sent back", async () => {
  const world = await openWorld();
  const { hold, hero } = levelActors();
  const visits: string[] = [];
  // Another zone is there before the doors: the physics knows it, and not the door yet.
  await world.spawn(60, 270, () => {
    useBoxCollider({ w: 30, h: 30, sensor: true, group: Groups.pickup });
  });
  const blocks = [{ at: [0, 320], w: 1000, h: 40 }];
  const scene = (name: "Cave" | "Forest", other: "Cave" | "Forest", start: number) =>
    defineScene(name, () => {
      const scenes = useScenes();
      const door = useActor(Door);
      onEnter(() => {
        visits.push(name);
        door.spawn({ w: 40, h: 60 }, { at: [60, 270] });
      });
      usePlatformerLevel(
        { hero: { at: [start, STANDING] }, blocks },
        { hero: hero.actor, block: Block },
      );
      useHook("platformer:door", () => void scenes.replace(other));
    });
  await startScenes(
    world.engine,
    (registry) => {
      registry.register(scene("Cave", "Forest", 0));
      registry.register(scene("Forest", "Cave", 60));
    },
    "Cave",
  );
  hold.x = 1;
  for (let i = 0; i < 60 && visits.length < 2; i += 1) await world.advance(1);
  hold.x = 0;
  await world.advance(60);
  expect(visits).toEqual(["Cave", "Forest"]);
  // It leaves the door, and comes back to it: this is a visit.
  hold.x = 1;
  await world.advance(20);
  hold.x = -1;
  for (let i = 0; i < 60 && visits.length < 3; i += 1) await world.advance(1);
  expect(visits).toEqual(["Cave", "Forest", "Cave"]);
});

describe("the ready Door", () => {
  /** One door in a scene, with the looks of this scene. */
  async function put(looks: PlatformerLooks = {}) {
    const { world, heard } = await stage();
    const scene = defineScene("Level", () => {
      const door = useActor(Door);
      usePlatformerLooks(looks);
      onEnter(() => void door.spawn({ w: 50, h: 80 }, { at: [200, 260] }));
    });
    await startScenes(world.engine, (registry) => registry.register(scene), "Level");
    await world.advance(1);
    return { world, heard };
  }

  it("is a box of its size, and a hero goes through it as soon as it touches it", async () => {
    const { world, heard } = await put();
    const [door] = drawn();
    expect(door).toMatchObject({ x: 200, y: 260, look: { w: 50, h: 80, color: "#9c6644" } });
    // The left side of the door is at 175, and the right one of the hero is 2 units before.
    const hero = await spawnHero(world, 163, STANDING);
    await world.advance(5);
    expect(heard).toEqual([]);
    hero.hold.x = 1;
    await world.advance(3);
    expect(heard).toEqual([[door?.id, hero.id]]);
  });

  it("has the look of its scene", async () => {
    const seen: unknown[] = [];
    await put({ door: ({ w, h, state, facing }) => void seen.push({ w, h, state, facing }) });
    expect(seen).toEqual([{ w: 50, h: 80, state: "idle", facing: 1 }]);
    expect(drawn()).toEqual([]);
  });
});
