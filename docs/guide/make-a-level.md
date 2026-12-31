# Make a level

A level is plain data: a hero, blocks, platforms, enemies and coins. It holds no function and no actor, so a JSON file is a level too. Write it in `platformerLevel({ … })`, as below: the function gives the same data back. TypeScript stops you at a wrong key, and the build at a [wrong value](#when-a-level-is-wrong). In a JSON file, only the check in dev sees a key that is not known or a size of 0. `PlatformerLevel` is the type of a level.

```ts
import { platformerLevel } from "@gwenjs/platformer-2d";

export const cave = platformerLevel({
  hero: { at: [0, 280], jump: 700, gravity: 1200 },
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
});
```

Places and sizes are in world units, and +y is down. `at` is the centre of a thing.

| Field | What it holds |
|---|---|
| `hero` | `at`, and any [setting of the movement](./move-a-hero.md#the-settings) |
| `blocks` | What does not move: `at`, `w`, `h`, and a `name` if you want one |
| `platforms` | What moves and carries the hero: `at`, `w`, `h` and a path |
| `enemies` | `at` and a path |
| `coins` | The place of each coin |
| `respawns` | Where the hero [comes back](#where-the-hero-comes-back): `at`, and `w`, `h` if 40 by 60 is not right |
| `run`, `jump`, `gravity`… | A [setting of the movement](./move-a-hero.md#the-settings) for this level. The one of `hero` wins over it. `gravity` is for the [crates](#its-gravity) too |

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

`PlatformerActors` is the type of the second argument. `hero` and `block` are always there. The others are needed when the level has their list: with `enemies` and no `enemy`, TypeScript says that `enemy` is missing. `gravity` is needed when the level [sets one](#its-gravity). For a level typed `const cave: PlatformerLevel`, all of them are needed: that type does not say which lists are there, `platformerLevel` does. An actor that you do not give is not in your game. `score` is made once with the level: the [score on the screen](./enemies-and-coins.md#on-the-screen), for example.

The level is made when the scene starts, and it leaves with the scene. An `onEnter` written after the call finds it ready. In a scene with `keepAlive`, the level sleeps and wakes as it was, and your `onEnter` runs again.

## Where the hero comes back

The [ready `Hero`](./ready-actors.md) that is hurt goes back to the last respawn point that it touched. Before the first one, it goes back to the start of the level. Nothing else is made again: a coin that was taken stays taken.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, RespawnPoint } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

const cave = {
  hero: { at: [0, 280] },
  blocks: [{ at: [0, 320], w: 2000, h: 40 }],
  respawns: [{ at: [400, 280] }],
};

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, respawn: RespawnPoint });
});
```

- Your own hero does the same with `onHurt: movement.respawn`: see [enemies](./enemies-and-coins.md#enemies). `movement.respawn()` works from anywhere, a button of your menu for example.
- Your own point is an actor that calls `useRespawnPoint`, with `{ w: 40, h: 60 }` for example. It makes the zone: do not add a collider. It works with no level too: the start is then the first place of the hero.
- The centre of the hero goes to the centre of the point. Leave it room above the floor.

A hero that falls out of its level falls for ever. With `useFallLimit`, it comes back too, once it is 200 units under the `bounds` of the level. The kit does not see a ground that your game adds itself, such as a tilemap: with one under the level, give a larger distance. It is the second argument:

```ts
import { useFallLimit } from "@gwenjs/platformer-2d";

useFallLimit(usePlatformerLevel(cave, { hero: Hero, block: Block, respawn: RespawnPoint }), 400);
```

Each return sends `platformer:respawn`, after `platformer:hurt` or `platformer:fall`. To take a life, listen to it:

```ts
import { useHook } from "@gwenjs/core";
import { defineStore, useStore } from "@gwenjs/core/store";
import { defineSystem } from "@gwenjs/core/system";

export const Run = defineStore("run", () => ({ lives: 3 }));

export const Lives = defineSystem("lives", () => {
  const run = useStore(Run);
  useHook("platformer:respawn", () => {
    run.lives -= 1;
  });
});
```

## Follow the hero with a camera

The call returns a `PlacedLevel`: the `hero` and the `cameraBounds` of the level. That is what a camera needs, the one of `@gwenjs/camera2d` for example:

```ts
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";
import { hills } from "../levels/hills";

export const Hills = defineScene("Hills", () => {
  const { hero, cameraBounds } = usePlatformerLevel(hills, { hero: Hero, block: Block });
  const camera = use2DCamera({ bounds: cameraBounds });
  onEnter(() => camera.follow(hero.entityId));
});
```

Read `hero.entityId` in an `onEnter` written after the call: the hero is made when the scene starts. Before, it throws [`PLATFORMER:HERO_NOT_READY`](../api/errors.md#platformer-hero-not-ready). `coins` holds the id of each coin, in the order of the level: it is empty before the scene starts. In a [world](./many-levels.md#what-stays), the coins taken before are not in it, unless `keep.coins` is `false`.

`bounds` is `{ x, y, width, height }`, and `x`, `y` is its top left. It holds the start of the hero, the blocks, the coins, and the platforms and enemies with their paths. A level does not know the size of a hero, a coin or an enemy: `bounds` reads their centre.

`cameraBounds` is the same box with no top. Give it to the camera as it is, whatever the size of the screen: the view stops at both sides and at the bottom of the level, and goes as high as the hero jumps. A level narrower than the screen is in the middle of it, and a lower one rests on the bottom of the screen.

For a ceiling, in a level higher than the screen, write `use2DCamera({ bounds })`: the view stops at the top of the highest thing too, and a hero that jumps over it leaves the screen.

## The settings of a level

A setting is read from the kit, then the [game](./move-a-hero.md#the-settings), then the level, then `hero`: the last one wins. So `gravity: 400` at the root of a level makes its hero jump higher there, and not in the others. A setting that nobody writes keeps the [value of the kit](./move-a-hero.md#the-settings).

### Its gravity

`gravity` at the root of a level pulls its hero, and the crates and the other dynamic bodies too. Give `useGravity`, of `@gwenjs/physics2d`, with the actors: with no `gravity` there, TypeScript says that it is missing.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { useGravity } from "@gwenjs/physics2d";
import { platformerLevel, usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

const moon = platformerLevel({
  gravity: 400,
  hero: { at: [0, 280] },
  blocks: [{ at: [0, 320], w: 1000, h: 40 }],
});

export const Moon = defineScene("Moon", () => {
  usePlatformerLevel(moon, { hero: Hero, block: Block, gravity: useGravity });
});
```

- The next level has its own gravity. In a level that sets none, the crates and the hero have the one of [`platformer()`](./getting-started.md#in-one-line). In a game without this line, the crates have the one of `physics2d()`, and the hero the one of the kit.
- For the hero only, write it in `hero`: `hero: { at: [0, 280], gravity: 400 }`. It needs no `useGravity`.
- Write `platformerLevel({ … })`, as above: a level with no gravity then asks for nothing. One typed `const moon: PlatformerLevel` asks for `gravity`, even when it sets none.
- With two levels in one scene, the crates have the gravity of the last one that sets it.
- The `gravityScale` of a crate still multiplies it.

## When a level is wrong

A mistake in the level stops the build, and the scene in dev. The error gives the path of each mistake and its fix: `level.blocks.2.h is 0. Give a finite number above 0.` It finds a size of 0, a number that is not finite, a `from` that is not less than its `to`, a hero or a respawn point inside a block, a key that is not known, a list with no actor and a gravity with no `useGravity`. The [errors](../api/errors.md#platformer-level-invalid) say more. A shipped game does not hold these checks.

With [`platformer()`](./getting-started.md#in-one-line) in `gwen.config.ts`, the build reads the level in your code, and does not run the game. So the form of the level decides who checks it:

| The level | In the build | In dev |
|---|---|---|
| Written in `platformerLevel({ … })`, or in the call `usePlatformerLevel({ … }, …)` | yes, with the file and the line | yes |
| The same, with a `const` of the same file for a number, a text or a boolean: `h: HIGH` | yes | yes |
| With a `const` that holds an object or a list, an imported value or a call | no | yes |
| A JSON file | no | yes |

Without the line `platformer()`, only dev checks the levels. The build does not know your actors: a list with no actor and a gravity with no `useGravity` are read in dev only. With `debug: true` in `engine`, in `gwen.config.ts`, the build says each call of these two functions whose level it did not read. A level imported in the call of `usePlatformerLevel` is one, even when its file is read.

## Save while the game runs

In dev, save a level, in TypeScript or in JSON, and see it at once: the hero keeps its place, and its speed with `usePlatformerMovement`. The score of the kit goes back to 0 with all the coins, or in a [world](./many-levels.md#what-stays) to the score and the coins that the hero came in with, so nothing is counted twice: put back what your game counts in `useHook("platformer:reload", …)`. A hero that is now inside a block goes to the nearest free place, or to its start. A hero that fell under the level goes to its start. The console says so. The hero forgets the respawn point that it touched: hurt, it goes back to the start of the level.

A file with a mistake waits for your next good save, and GWEN shows the mistake on the page until then, or until you close it. When the first save of a page has a syntax error, or when the game is broken as the page opens, the next good save loads the page again.

## What your actors get

An actor of a level gets props. Write their type, and your actor fits the level.

| Actor | Type of its props | What they hold |
|---|---|---|
| Hero | `HeroProps` | `at`, where it starts, and the settings of the level, then the ones of `hero` |
| Blocks | `BlockProps` | `boxes`: each has `w`, `h`, `offsetX` and `offsetY`. And `name` |
| Platform | `PlatformProps` | `w`, `h`, `from`, `to`, `speed`, `vertical` |
| Enemy | `EnemyProps` | `from`, `to`, `speed`, `vertical` |
| Respawn point | `RespawnPointProps` | `w`, `h` |
| Coin, score | none | The place of a coin is the one of its actor |

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { BlockProps, HeroProps } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", (props: HeroProps) => {
  usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});

export const Block = defineActor("block", ({ boxes }: BlockProps) => {
  for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
});
```

One actor holds all the blocks that have no name: 1,000 blocks are made much faster than 1,000 actors. A block with a `name` is an actor of its own, with one box: it can have its own look, or break, without the others. Name the blocks that need it only: each name costs an actor.

The [ready `Block`](./ready-actors.md) also makes one small actor to draw each box. So each block takes one of the 10,000 entities that a game has by default: beyond that, the level stops with `CORE:ENTITY_LIMIT_REACHED`. Write `engine: { maxEntities: 20_000 }` in `gwen.config.ts`, or join the blocks that touch.
