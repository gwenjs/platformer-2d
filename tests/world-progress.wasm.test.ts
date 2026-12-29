// What stays when the hero leaves a level of a world, on the real navigator and the real physics.
import { defineActor } from "#gwen/actor";
import { emit } from "#gwen/core";
import { defineScene, onEnter, useScenes } from "#gwen/scene";
import type { SceneOptions, SceneSelf } from "#gwen/scene";
import { defineStore, useSave, useStore } from "#gwen/store";
import { startScenes } from "@gwenjs/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { useCoin, useScore } from "../src/index.js";
import { defineWorld, Progress, useDoor, useWorldLevel } from "../src/world.js";
import type { DoorProps, World } from "../src/world.js";
import { levelActors, recorder } from "./support/level.js";
import { floor, settle, stand } from "./support/levels.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** Each level has a coin on the way to its door, and one that nobody can reach. */
const FAR = [50, -500];
const NEAR = [50, stand(300)];
const levels = {
  cave: { hero: { at: [0, stand(300)] }, coins: [FAR, NEAR], blocks: [floor(300)] },
  forest: { hero: { at: [0, stand(500)] }, coins: [[50, stand(500)], FAR], blocks: [floor(500)] },
};
const doors = [
  { from: "cave", at: [150, 270], to: "forest" },
  { from: "forest", at: [150, 470], to: "cave" },
] as const;
const round: World<typeof levels, never> = defineWorld({ start: "cave", levels, doors });
/** What a game counts itself. */
const Run = defineStore("run", () => ({ lives: 3 }));

interface Played {
  readonly level: string;
  readonly coins: number;
  readonly score: { points: number };
  restart(): void;
}

async function play(world: World<typeof levels, never>, options: SceneOptions = {}) {
  const game = await openWorld();
  const { hold, hero, block } = levelActors();
  const door = recorder<DoorProps>("door", (props) => useDoor(props)).actor;
  const coin = defineActor("test:coin", () => useCoin({ w: 30, h: 30 }));
  const made: Played[] = [];
  const entered: number[] = [];
  const Level = (self: SceneSelf) => {
    const actors = { hero: hero.actor, block: block.actor, door, coin };
    const { level, coins, restart } = useWorldLevel(world, self, actors);
    const score = useScore();
    onEnter(() => void entered.push(score.points));
    made.push({
      level,
      score,
      restart,
      get coins() {
        return coins.length;
      },
    });
  };
  await startScenes(
    game.engine,
    (registry) => {
      registry.register(defineScene("Level", Level, options));
      registry.register(defineScene("Boss", Level));
      registry.register(defineScene("Shop", () => undefined));
    },
    "Level",
  );
  const inGame = <Value>(read: () => Value): Value => game.engine.run(read);
  const last = (): Played => {
    const played = made.at(-1);
    if (played === undefined) throw new Error("no level");
    return played;
  };
  return {
    game,
    hold,
    last,
    scenes: inGame(() => useScenes()),
    progress: inGame(() => useStore(Progress)),
    inGame,
    heroes: hero.made,
    /** The points that each level had when it started. */
    entered,
    /** The level on the screen: its name, how many coins it was made with, and the points. */
    now() {
      const { level, coins, score } = last();
      return [level, coins, score.points];
    },
    /** The hero runs to the right until this x. */
    async runTo(x: number) {
      hold.x = 1;
      const id = hero.made.at(-1)?.id;
      if (id === undefined) throw new Error("no hero");
      for (let i = 0; i < 120 && game.at(id).x < x; i += 1) await game.advance(1);
      hold.x = 0;
      await game.advance(1);
    },
    async walk() {
      let through = false;
      const stop = game.engine.hooks.hook("platformer:door", () => void (through = true));
      hold.x = 1;
      for (let i = 0; i < 120 && !through; i += 1) await game.advance(1);
      hold.x = 0;
      stop();
      expect(through).toBe(true);
      await settle(game);
    },
  };
}

describe("through a door", () => {
  it("the hero keeps its points and its lives", async () => {
    const { walk, now, entered, inGame } = await play(round);
    inGame(() => useStore(Run)).lives -= 1;
    expect(now()).toEqual(["cave", 2, 0]);
    await walk();
    expect(now()).toEqual(["forest", 2, 1]);
    expect(inGame(() => useStore(Run))).toEqual({ lives: 2 });
    await walk();
    expect(now()[2]).toBe(2);
    expect(entered).toEqual([0, 1, 2]);
  });

  it("a coin that was taken stays taken when the hero comes back, the others are there", async () => {
    const { walk, now, progress } = await play(round);
    await walk();
    await walk();
    expect(now()).toEqual(["cave", 1, 2]);
    await walk();
    expect(now()).toEqual(["forest", 1, 2]);
    // Their places, as the levels write them: what `useSave` writes.
    const coins = { cave: [NEAR], forest: [[50, stand(500)]] };
    expect(progress).toEqual({ points: 2, coins });
  });

  it("with `keep: { coins: false }`, the coins are there again, and they count", async () => {
    const { walk, now } = await play(defineWorld({ ...round, keep: { coins: false } }));
    await walk();
    await walk();
    expect(now()).toEqual(["cave", 2, 2]);
    await walk();
    expect(now()).toEqual(["forest", 2, 3]);
  });

  it("a point of the last frame goes to a level with its own scene", async () => {
    const coins = [[150, stand(300)]];
    const { walk, now, entered, scenes } = await play({
      ...round,
      levels: { ...levels, cave: { ...levels.cave, coins } },
      doors: [{ from: "cave", at: [150, 270], w: 30, to: "forest" }],
      scenes: { forest: "Boss" },
    });
    await walk();
    expect(scenes.current).toBe("Boss");
    expect(now()).toEqual(["forest", 2, 1]);
    expect(entered).toEqual([0, 1]);
  });
});

it("the points that come while the next level loads go with the hero", async () => {
  const { game, walk, entered, last } = await play({
    ...round,
    scenes: { forest: "Boss" },
  });
  const first = last().score;
  let loaded = (): void => undefined;
  const loads = new Promise<void>((done) => void (loaded = done));
  game.engine.hooks.hook("scene:preload", () => loads);
  await walk();
  // The next level is made, and the hero is still in the first one.
  expect(entered).toEqual([0]);
  first.points += 5;
  loaded();
  await settle(game);
  expect(entered).toEqual([0, 6]);
});

describe("a level that starts again after a hurt", () => {
  /** The hero takes a coin in `forest`, then is hurt. */
  async function hurt(world: World<typeof levels, never>) {
    const forest = { ...levels.forest, places: { gate: [10, stand(500)] } };
    const played = await play({
      ...world,
      levels: { ...levels, forest },
      doors: [{ ...doors[0], place: "gate" }],
    });
    const { game, walk, hold, heroes, inGame, last } = played;
    await walk();
    hold.x = 1;
    await game.advance(30);
    hold.x = 0;
    const id = heroes.at(-1)?.id;
    if (id === undefined) throw new Error("no hero");
    game.engine.hooks.hook("platformer:hurt", () => last().restart());
    inGame(() => emit("platformer:hurt", id, id));
    await settle(game);
    expect(heroes.map(({ at }) => at[0])).toEqual([0, 10, 10]);
    return played;
  }

  it("has the coins that nobody took, and the points", async () => {
    expect((await hurt(round)).now()).toEqual(["forest", 1, 2]);
  });

  it("with `keep: { coins: false }`, has all its coins back: they count again", async () => {
    const { now, hold, game } = await hurt(defineWorld({ ...round, keep: { coins: false } }));
    expect(now()).toEqual(["forest", 2, 2]);
    hold.x = 1;
    await game.advance(30);
    expect(now()).toEqual(["forest", 2, 3]);
  });
});

it("after a hurt with no `restart`, nothing is made again", async () => {
  const { game, runTo, heroes, inGame, now } = await play(round);
  await runTo(70);
  expect(now()).toEqual(["cave", 2, 1]);
  const [hero] = heroes;
  if (hero === undefined) throw new Error("no hero");
  inGame(() => emit("platformer:hurt", hero.id, hero.id));
  await settle(game);
  expect(heroes).toHaveLength(1);
  expect(now()).toEqual(["cave", 2, 1]);
});

it("a level that starts again knows each coin by its place", async () => {
  const last = [110, stand(300)];
  const cave = { ...levels.cave, coins: [NEAR, last] };
  const played = await play({ ...round, levels: { ...levels, cave }, doors: [] });
  const { game, runTo, now, progress } = played;
  const seen: unknown[] = [];
  for (const x of [60, 120]) {
    await runTo(x);
    played.last().restart();
    await settle(game);
    seen.push([now(), [...(progress.coins["cave"] ?? [])]]);
  }
  expect(seen).toEqual([
    [["cave", 1, 1], [NEAR]],
    [
      ["cave", 0, 2],
      [NEAR, last],
    ],
  ]);
});

/** Where a game is saved, for the next one too. */
function storage() {
  let slot: string | undefined;
  return {
    read: () => Promise.resolve(slot),
    write: (_key: string, text: string) => Promise.resolve(void (slot = text)),
    remove: () => Promise.resolve(void (slot = undefined)),
  };
}

it("a game that is loaded in a level, then `restart`: a coin that was taken does not count again", async () => {
  const { game, runTo, last, progress, now, inGame } = await play(round);
  game.engine.provide("saveStorage", storage());
  const save = inGame(() => useSave({ slot: "main", version: 1, stores: [Progress] }));
  await runTo(70);
  await save.write();
  inGame(() => Progress.reset());
  last().restart();
  await settle(game);
  expect(now()).toEqual(["cave", 2, 0]);
  expect(await save.load()).toEqual({ ok: true });
  last().restart();
  await settle(game);
  await runTo(70);
  expect(now()).toEqual(["cave", 1, 1]);
  expect(progress.coins).toEqual({ cave: [NEAR] });
});

describe("a saved game, after an update of its level", () => {
  /** The hero takes `NEAR`, and the game is saved. The next version of the game has these coins. */
  async function update(coins: number[][]) {
    const slot = storage();
    const saveOf = ({ game, inGame }: Awaited<ReturnType<typeof play>>) => {
      game.engine.provide("saveStorage", slot);
      return inGame(() => useSave({ slot: "main", version: 1, stores: [Progress] }));
    };
    const before = await play(round);
    await before.runTo(70);
    await saveOf(before).write();

    const cave = { ...levels.cave, coins };
    const after = await play({ ...round, levels: { ...levels, cave } });
    expect(await saveOf(after).load()).toEqual({ ok: true });
    after.last().restart();
    await settle(after.game);
    const [, left] = after.now();
    await after.runTo(70);
    return { left, points: after.now()[2] };
  }

  it("with one more coin at the start of the list, keeps the coin that was taken", async () => {
    expect(await update([[50, -900], FAR, NEAR])).toEqual({ left: 2, points: 1 });
  });

  it("with the same coins in another order, keeps the coin that was taken", async () => {
    expect(await update([NEAR, FAR])).toEqual({ left: 1, points: 1 });
  });

  it("a coin that was moved is a new coin", async () => {
    expect(await update([FAR, [55, stand(300)]])).toEqual({ left: 2, points: 2 });
  });
});

it("two coins at one place give two points, and are written once", async () => {
  const cave = { ...levels.cave, coins: [NEAR, NEAR, FAR] };
  const { game, runTo, last, now, progress } = await play({
    ...round,
    levels: { ...levels, cave },
  });
  await runTo(70);
  expect(progress).toEqual({ points: 2, coins: { cave: [NEAR] } });
  last().restart();
  await settle(game);
  expect(now()).toEqual(["cave", 1, 2]);
});

it("a coin that is taken twice is written once, for a game loaded with no `restart`", async () => {
  const { runTo, progress } = await play(round);
  progress.coins = { cave: [[...NEAR]] };
  await runTo(70);
  expect(progress).toEqual({ points: 1, coins: { cave: [NEAR] } });
});

describe("the points", () => {
  it("are one number: a listener of a coin reads the same in the score and in the progress", async () => {
    const { game, walk, last, progress } = await play(round);
    const read: number[][] = [];
    game.engine.hooks.hook("platformer:coin", () => {
      read.push([last().score.points, progress.points]);
    });
    await walk();
    await walk();
    expect(read.map(([score, saved]) => saved === score)).toEqual([true, true]);
    expect(read.at(-1)?.[0]).toBeGreaterThan(0);
  });

  it("are 0 in a new game, and all the coins are back", async () => {
    const { walk, now, scenes, inGame } = await play(round);
    await walk();
    expect(now()).toEqual(["forest", 2, 1]);
    // In the level, as a "game over" does it: what the level counted does not come back.
    inGame(() => Progress.reset());
    await scenes.push("Shop");
    await scenes.replace("Shop", undefined, { clearHistory: true });
    await scenes.replace("Level");
    expect(now()).toEqual(["cave", 2, 0]);
  });

  it("follow a game that is loaded in a level, with the points of the same frame", async () => {
    const { game, now, progress, inGame, heroes } = await play(round);
    progress.points = 50;
    // A coin of the game, that is not one of the level.
    const id = heroes[0]?.id;
    if (id === undefined) throw new Error("no hero");
    inGame(() => emit("platformer:coin", id, id));
    await game.advance(1);
    expect(now()[2]).toBe(51);
    expect(progress.points).toBe(51);
    expect(progress.coins).toEqual({});
  });

  it("that the game gives as it leaves the level are kept", async () => {
    const { last, progress, scenes } = await play(round);
    last().score.points += 5;
    await scenes.push("Shop");
    expect(progress.points).toBe(5);
  });

  it("of a level that slept are the ones of now", async () => {
    const { game, now, progress, scenes } = await play(round, { keepAlive: true });
    await scenes.push("Shop");
    progress.points += 10;
    await scenes.back();
    await game.advance(1);
    expect(now()).toEqual(["cave", 2, 10]);
    expect(progress.points).toBe(10);
  });
});
