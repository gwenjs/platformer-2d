# Make a level

A level is plain data: a hero, blocks, platforms, enemies and coins. It holds no function and no actor, so a JSON file is a level too. `PlatformerLevel` is its type. With `satisfies PlatformerLevel`, as below, TypeScript stops you at a wrong key. It does not see one in a JSON file: the [check in dev](#when-a-level-is-wrong) does.

```ts
import type { PlatformerLevel } from "@gwenjs/platformer-2d";

export const cave = {
  gravity: 1200,
  hero: { at: [0, 280], jump: 700 },
  blocks: [
    { at: [0, 320], w: 1000, h: 40 },
    { at: [300, 250], w: 40, h: 40, name: "ice" },
  ],
  platforms: [{ at: [700, 300], w: 120, h: 20, from: 600, to: 900, speed: 80 }],
  enemies: [{ at: [200, 280], from: 100, to: 260, speed: 60 }],
  coins: [
    [100, 250],
    [150, 250],
  ],
} satisfies PlatformerLevel;
```

Places and sizes are in world units, and +y is down. `at` is the centre of a thing.

| Field | What it holds |
|---|---|
| `hero` | `at`, and any [setting of the movement](./move-a-hero.md#the-settings) |
| `blocks` | What does not move: `at`, `w`, `h`, and a `name` if you want one |
| `platforms` | What moves and carries the hero: `at`, `w`, `h` and a path |
| `enemies` | `at` and a path |
| `coins` | The place of each coin |
| `run`, `jump`, `gravity`… | A [setting of the movement](./move-a-hero.md#the-settings) for this level. The one of `hero` wins over it |

A path is `from`, `to` and `speed`: the thing goes back and forth between two x, or between two y with `vertical: true`. They are places of its centre, and `from` is less than `to`. If `at` is outside of them, it comes in first. Between them, it starts to the right, or down; with a `speed` below 0, to the left, or up.

## Put it in a scene

Call `usePlatformerLevel` in your own scene, beside the rest of your code. Give it the level and the actors that play it.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Hero } from "../actors/Hero";
import { Lift } from "../actors/Lift";
import { Slime } from "../actors/Slime";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Lift, enemy: Slime, coin: Coin });
});
```

`PlatformerActors` is the type of the second argument. `hero` and `block` are always there. The others are needed when the level has their list: with `enemies` and no `enemy`, TypeScript says that `enemy` is missing. For a level typed `const cave: PlatformerLevel`, all of them are needed: that type does not say which lists are there, `satisfies` does. An actor that you do not give is not in your game. `score` is made once with the level: a text on the screen, for example.

The level is made when the scene starts, and it leaves with the scene. An `onEnter` written after the call finds it ready.

## When a level is wrong

In dev, a mistake in the level stops the scene, in a JSON file too. The error gives the path of each mistake and its fix: `level.blocks.2.h is 0. Give a number above 0.` It finds a size of 0, a number that is not finite, a `from` that is not less than its `to`, a hero inside a block, a key that is not known and a list with no actor. The [errors](../api/errors.md#platformer-level-invalid) say more. A shipped game does not hold these checks.

## What your actors get

An actor of a level gets props. Write their type, and your actor fits the level.

| Actor | Type of its props | What they hold |
|---|---|---|
| Hero | `HeroProps` | `at`, where it starts, and the settings of the level, then the ones of `hero` |
| Blocks | `BlockProps` | `boxes`: each has `w`, `h`, `offsetX` and `offsetY`. And `name` |
| Platform | `PlatformProps` | `w`, `h`, `from`, `to`, `speed`, `vertical` |
| Enemy | `EnemyProps` | `from`, `to`, `speed`, `vertical` |
| Coin, score | none | The place of a coin is the one of its actor |

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { BlockProps, HeroProps } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/player";

export const Hero = defineActor("hero", (props: HeroProps) => {
  usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});

export const Block = defineActor("block", ({ boxes }: BlockProps) => {
  for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
});
```

One actor holds all the blocks that have no name: 1,000 blocks are made about 10 times faster than 1,000 actors. A block with a `name` is an actor of its own, with one box: it can have its own look, or break, without the others. Name the blocks that need it only: each name costs an actor.
