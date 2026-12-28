// The score, on an engine with no physics.
import { defineActor, defineActorPool, useActor, useActorPool, useSelf } from "#gwen/actor";
import { createEntityId, emit, useHook } from "#gwen/core";
import { defineScene, onEnter, useSystem } from "#gwen/scene";
import type { SceneFactory } from "#gwen/scene";
import { useStore } from "#gwen/store";
import { defineSystem } from "#gwen/system";
import { createRealEngine, hotReplaceActor, startScenes } from "@gwenjs/core/testing";
import type { RealEngineHandle } from "@gwenjs/core/testing";
import { afterEach, expect, it } from "vitest";
import { Score, useScore } from "../src/index.js";

const opened: RealEngineHandle[] = [];
afterEach(async () => {
  for (const handle of opened.splice(0)) await handle.dispose();
});

const HERO = createEntityId(1, 0);
const OTHER = createEntityId(2, 0);

/** Starts the first scene of a game that has no physics. */
async function play(...scenes: SceneFactory[]) {
  const handle = await createRealEngine({ variant: "light", maxEntities: 8 });
  opened.push(handle);
  const { engine } = handle;
  await startScenes(
    engine,
    (registry) => scenes.forEach((scene) => registry.register(scene)),
    scenes[0]?.sceneName,
  );
  return {
    engine,
    go: (name: string) => engine.inject("scenes").replace(name),
    coin: () => engine.run(() => emit("platformer:coin", OTHER, HERO)),
    stomp: () => engine.run(() => emit("platformer:stomp", OTHER, HERO)),
  };
}

it("a coin is one point and an enemy none, in a game with no physics", async () => {
  let score = { points: -1 };
  const game = await play(defineScene("Level", () => void (score = useScore())));
  expect(game.engine.tryInject("physics2d")).toBeUndefined();
  expect(score.points).toBe(0);
  game.coin();
  game.coin();
  game.stomp();
  expect(score.points).toBe(2);
});

it("the game says what a coin and an enemy are worth", async () => {
  let score = { points: -1 };
  const game = await play(
    defineScene("Level", () => void (score = useScore({ coin: 10, stomp: 100 }))),
  );
  game.coin();
  game.stomp();
  expect(score.points).toBe(110);
});

it("each level starts at 0", async () => {
  const seen: { points: number }[] = [];
  const level = (name: string): SceneFactory => defineScene(name, () => void seen.push(useScore()));
  const game = await play(level("One"), level("Two"));
  game.coin();
  await game.go("Two");
  expect(seen.map(({ points }) => points)).toEqual([1, 0]);
  game.coin();
  expect(seen.map(({ points }) => points)).toEqual([1, 1]);
});

it("useStore(Score) reads it from anywhere in the scene, and writes to it", async () => {
  const states: { points: number }[] = [];
  const Hud = defineSystem("hud", () => void states.push(useStore(Score)));
  const game = await play(
    defineScene("Level", () => {
      states.push(useScore());
      Object.assign(useStore(Score), { points: 5 });
      useSystem(Hud());
    }),
  );
  game.coin();
  expect(states.map(({ points }) => points)).toEqual([6, 6]);
});

it("called twice in a scene, it counts once, and goes on when the first caller ends", async () => {
  const scores: { points: number }[] = [];
  const Counter = defineActor("test:counter", (worth: { coin: number }) => {
    scores.push(useScore(worth));
  });
  let endFirst = (): void => undefined;
  const game = await play(
    defineScene("Level", () => {
      const counters = useActor(Counter);
      onEnter(() => {
        // One object for the two: they are still two callers.
        const worth = { coin: 10 };
        const first = counters.spawn(worth);
        counters.spawn(worth);
        endFirst = () => counters.despawn(first);
      });
    }),
  );
  game.coin();
  expect(scores.map(({ points }) => points)).toEqual([10, 10]);
  endFirst();
  game.coin();
  expect(scores.map(({ points }) => points)).toEqual([20, 20]);
});

it("the first caller sleeps: the score goes on, and does not count twice when it wakes", async () => {
  let score = { points: -1 };
  let hud: { pause(): void; resume(): void } | undefined;
  const Hud = defineSystem("hud", () => void useScore({ coin: 10 }));
  const game = await play(
    defineScene("Level", () => {
      hud = useSystem(Hud());
      score = useScore();
    }),
  );
  hud?.pause();
  game.coin();
  expect(score.points).toBe(10);
  hud?.resume();
  game.coin();
  expect(score.points).toBe(20);
});

it("the first caller goes back to its pool: the score goes on", async () => {
  let score = { points: -1 };
  let release = (): void => undefined;
  const Counters = defineActorPool(
    defineActor("test:pooled-counter", () => {
      useScore();
      return {};
    }),
    { size: 1 },
  );
  const Counter = defineActor("test:counter", () => void (score = useScore()));
  const game = await play(
    defineScene("Level", () => {
      const pool = useActorPool(Counters);
      const counters = useActor(Counter);
      onEnter(() => {
        const first = pool.acquire();
        if (first !== null) release = () => pool.release(first);
        counters.spawn();
      });
    }),
  );
  release();
  await game.engine.advance(1 / 60);
  game.coin();
  expect(score.points).toBe(1);
});

it("the first caller ends on the coin: the coin counts once", async () => {
  let score = { points: -1 };
  const Once = defineActor("test:once", () => {
    score = useScore();
    const self = useSelf();
    useHook("platformer:coin", () => self.release());
  });
  const Counter = defineActor("test:counter", () => void useScore());
  const game = await play(
    defineScene("Level", () => {
      const [once, counter] = [useActor(Once), useActor(Counter)];
      onEnter(() => {
        once.spawn();
        counter.spawn();
      });
    }),
  );
  game.coin();
  expect(score.points).toBe(1);
  game.coin();
  expect(score.points).toBe(2);
});

it("counts until the scene ends, even when its caller ends", async () => {
  let score = { points: -1 };
  let end = (): void => undefined;
  const Counter = defineActor("test:counter", () => {
    score = useScore();
    const self = useSelf();
    end = () => self.release();
  });
  const game = await play(
    defineScene("Level", () => {
      const counters = useActor(Counter);
      onEnter(() => void counters.spawn());
    }),
  );
  end();
  await game.engine.advance(1 / 60);
  game.coin();
  expect(score.points).toBe(1);
});

it("a scene that sleeps does not count the coins of another one", async () => {
  let town = { points: -1 };
  let house = { points: -1 };
  const game = await play(
    defineScene("Town", () => void (town = useScore()), { keepAlive: true }),
    defineScene("House", () => void (house = useScore())),
  );
  game.coin();
  await game.engine.inject("scenes").push("House");
  game.coin();
  expect([town.points, house.points]).toEqual([1, 1]);
  await game.engine.inject("scenes").back();
  game.coin();
  expect(town.points).toBe(2);
});

it("a hot edit of the first caller changes the points of the next coins, a second call does not", async () => {
  let score = { points: -1 };
  const show = (coin: number) =>
    defineActor("test:show-score", () => {
      score = useScore({ coin });
      useScore({ coin: 1000 });
    });
  const Show = show(10);
  const Other = defineActor("test:other", () => void useScore({ coin: 500 }));
  const game = await play(
    defineScene("Level", () => {
      const [first, second] = [useActor(Show), useActor(Other)];
      onEnter(() => {
        first.spawn();
        second.spawn();
      });
    }),
  );
  game.coin();
  expect(score.points).toBe(10);
  await hotReplaceActor(Show, show(20));
  game.coin();
  expect(score.points).toBe(30);
});
