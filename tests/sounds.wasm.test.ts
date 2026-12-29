import { createEntityId, emit } from "#gwen/core";
import { defineScene } from "#gwen/scene";
import { createRealEngine, startScenes } from "@gwenjs/core/testing";
import type { RealEngineHandle } from "@gwenjs/core/testing";
import { afterEach, expect, it } from "vitest";
import { Groups, PlatformerHooks, useCoin, usePlatformerSounds } from "../src/index.js";
import type { PlatformerSounds } from "../src/index.js";
import { WorldHooks } from "../src/world.js";
import { spawnHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";

const opened: RealEngineHandle[] = [];
afterEach(async () => {
  await closeWorlds();
  for (const handle of opened.splice(0)) await handle.dispose();
});

const HERO = createEntityId(1, 0);
const OTHER = createEntityId(2, 0);
/** What makes each sound of the kit play. */
const EVENTS: Record<keyof PlatformerSounds, () => void> = {
  jump: () => emit("platformer:jump", HERO, "air"),
  land: () => emit("platformer:land", HERO),
  stomp: () => emit("platformer:stomp", OTHER, HERO),
  hurt: () => emit("platformer:hurt", HERO, OTHER),
  coin: () => emit("platformer:coin", OTHER, HERO),
  fall: () => emit("platformer:fall", HERO),
  respawnPoint: () => emit("platformer:respawn-point", OTHER, HERO),
  respawn: () => emit("platformer:respawn", HERO),
  door: () => emit("platformer:door", OTHER, HERO),
};

/** A library of sounds. Like the ones of a game, its sounds read `this`. */
function library() {
  const played: string[] = [];
  const sound = (name: string) => ({
    name,
    play() {
      played.push(this.name);
      return played.length;
    },
  });
  return { played, sound };
}

/** Starts the scene "One" of a game with no physics. */
async function play(one: () => void) {
  const handle = await createRealEngine({ variant: "light", maxEntities: 8 });
  opened.push(handle);
  const { engine } = handle;
  const scenes = [defineScene("One", one), defineScene("Two", () => undefined)];
  await startScenes(engine, (all) => scenes.forEach((scene) => all.register(scene)), "One");
  return engine;
}

it("a hero that jumps, lands and takes a coin plays the three sounds, in this order", async () => {
  const world = await openWorld();
  const { played, sound } = library();
  world.engine.run(() =>
    usePlatformerSounds({ jump: sound("jump"), land: sound("land"), coin: sound("coin") }),
  );
  await world.block({ x: 0, y: 40, w: 800, h: 40, group: Groups.ground });
  const { hold } = await spawnHero(world, 0, 0);
  await world.advance(5);
  played.length = 0;
  hold.jump = true;
  await world.advance(1);
  expect(played).toEqual(["jump"]);
  hold.jump = false;
  await world.advance(90);
  expect(played).toEqual(["jump", "land"]);
  await world.spawn(60, 0, () => useCoin({ w: 20, h: 20 }));
  hold.x = 1;
  await world.advance(60);
  expect(played).toEqual(["jump", "land", "coin"]);
});

it("each event of a game plays its own sound, once", async () => {
  const { played, sound } = library();
  const { jump, land, stomp, hurt, coin, fall, respawnPoint, respawn, door } = EVENTS;
  const names = Object.keys(EVENTS);
  const engine = await play(() =>
    usePlatformerSounds({
      jump: sound("jump"),
      land: sound("land"),
      stomp: sound("stomp"),
      hurt: sound("hurt"),
      coin: sound("coin"),
      fall: sound("fall"),
      respawnPoint: sound("respawnPoint"),
      respawn: sound("respawn"),
      door: sound("door"),
    }),
  );
  engine.run(() =>
    [jump, land, stomp, hurt, coin, fall, respawnPoint, respawn, door].forEach((e) => e()),
  );
  expect(played).toEqual(names);
  // An event that is added to the kit has its sound. `reload` is for dev only.
  const events = Object.keys({ ...PlatformerHooks, ...WorldHooks }).filter(
    (name) => name !== "platformer:reload",
  );
  const camel = (name: string) => name.replace(/-(\w)/g, (_all, letter) => letter.toUpperCase());
  expect(events.map((name) => camel(name.slice("platformer:".length))).sort()).toEqual(
    [...names].sort(),
  );
});

it("an event with no sound is silent, and the others play", async () => {
  const { played, sound } = library();
  const engine = await play(() => usePlatformerSounds({ coin: sound("coin") }));
  engine.run(() => {
    EVENTS.jump();
    EVENTS.coin();
  });
  expect(played).toEqual(["coin"]);
});

it("the sounds of a scene end with it", async () => {
  const { played, sound } = library();
  const engine = await play(() => usePlatformerSounds({ coin: sound("coin") }));
  engine.run(EVENTS.coin);
  await engine.inject("scenes").replace("Two");
  engine.run(EVENTS.coin);
  expect(played).toEqual(["coin"]);
});
