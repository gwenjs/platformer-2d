# Getting started

## In one line

`@gwenjs/platformer-2d/module` lists the modules of a platformer for you.

The kit is not published yet: this command works from the first release.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d @gwenjs/camera2d @gwenjs/input @gwenjs/renderer-html
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
```

`PlatformerOptions` is the type of its options. They are the [settings](./move-a-hero.md#the-settings) of all the heroes, and `controls`, the [keys](#controls):

```ts
platformer({ gravity: 900, run: 300, controls: { jump: ["KeyW"] } });
```

`gravity` pulls the hero, and the crates and the other dynamic bodies too: 1500 when you do not write it. A game that lists `physics2d()` itself, with no `platformer()`, keeps the one of `physics2d()` for its crates, about 490.

Change what the line brings with `modules`. Each name takes the options of its module.

| Name | Package | You can also write |
|---|---|---|
| `physics2d` | `@gwenjs/physics2d` | |
| `camera` | `@gwenjs/camera2d` | `false`, or another module |
| `input` | `@gwenjs/input` | `false`, when your game has its [own keys](./use-your-own.md): nothing reads `controls` then |
| `renderer` | `@gwenjs/renderer-html` | `false`, or another renderer |

With `false` or another module, you do not install the package. TypeScript then needs `skipLibCheck: true`, as in the games that `gwen init` makes.

`modules: { physics2d: { gravity: { y: 490 } } }` changes the crates only.

The game also runs on `@gwenjs/renderer-canvas`, which draws it on one canvas and shows its [score](./enemies-and-coins.md#on-the-screen):

```sh
pnpm add @gwenjs/renderer-canvas
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererCanvas from "@gwenjs/renderer-canvas/module";

export default defineConfig({
  modules: [platformer({ modules: { renderer: rendererCanvas() } })],
});
```

`@gwenjs/renderer-three` shows no text. For a score, list `@gwenjs/renderer-html` too, and say which one draws:

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import three from "@gwenjs/renderer-three/module";

export default defineConfig({
  modules: [platformer({ modules: { renderer: three() } }), rendererHtml()],
  contracts: { visual: "@gwenjs/renderer-three" },
});
```

## Without the line

The kit is a library too: a game can use its parts, and list its modules itself. The physics is the one that the kit needs.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

export default defineConfig({
  modules: [physics2d()],
});
```

## The parts

Take the parts you want. A part you do not import is not in your game.

| Import | What it holds | Needs |
|---|---|---|
| `@gwenjs/platformer-2d` | The rules: [groups](#groups), [events](#events), the [movement of a hero](./move-a-hero.md) and a [level](./make-a-level.md) made from data | `@gwenjs/physics2d` |
| `@gwenjs/platformer-2d/controls` | The [controls](#controls) of the hero, and `usePlayerIntent` to [move it](./move-a-hero.md) with them | `@gwenjs/input` |
| `@gwenjs/platformer-2d/actors` | Five [ready actors](./ready-actors.md): a block, a platform, an enemy, a coin and a door | `@gwenjs/physics2d` and a renderer |
| `@gwenjs/platformer-2d/hud` | The [score on the screen](./enemies-and-coins.md#on-the-screen) | A renderer that shows texts |
| `@gwenjs/platformer-2d/ldtk` | Levels [drawn in LDtk](./draw-levels-with-ldtk.md), for `gwen.config.ts` | Nothing |
| `@gwenjs/platformer-2d/looks` | The [pictures](./give-it-your-art.md) of the ready actors, and of yours | A renderer that draws pictures |
| `@gwenjs/platformer-2d/module` | The kit [in one line](#in-one-line) of `gwen.config.ts` | `@gwenjs/physics2d`, and the packages of the line that you keep |
| `@gwenjs/platformer-2d/player` | The [ready hero](./ready-actors.md) | `@gwenjs/physics2d`, `@gwenjs/input` and a renderer |
| `@gwenjs/platformer-2d/world` | The doors of a game with [many levels](./many-levels.md) | `@gwenjs/physics2d` |

The rules draw nothing, read no key and play no sound: you choose the packages that do. To see a level at once, start with the [ready actors](./ready-actors.md): they are drawn as boxes.

## Groups

`Groups` says what touches what. Give one of its groups to each collider.

| Group | For | Touches |
|---|---|---|
| `hero` | The hero | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | An enemy | `hero`, `ground`, `prop` |
| `ground` | The floor, a wall, a platform | `hero`, `enemy`, `prop` |
| `pickup` | A coin, a key | `hero` |
| `prop` | An ordinary object of your game | `hero`, `enemy`, `ground`, `prop` |
| `ladder` | A ladder: a place, not an obstacle | Nothing |

A crate rests on the floor, and the hero stands on it:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

A world has one table of groups. With the kit, use `Groups` for every collider of the game, and not a table of your own beside it.

## Events

The parts of the kit speak through events. `PlatformerHooks` declares them, and your game listens with `useHook`, for a sound, a score or an effect. Each argument has its type, with no cast: `hero`, `enemy`, `coin` and `point` are the ids of entities. TypeScript knows these events once one file of the game imports `@gwenjs/platformer-2d`, for `Groups` or for anything else. The event of a door is in `WorldHooks`: see [Many levels](./many-levels.md).

| Event | Arguments | When |
|---|---|---|
| `platformer:jump` | `hero`, `"ground"` or `"air"` | The hero jumps |
| `platformer:land` | `hero` | The hero touches the ground again |
| `platformer:stomp` | `enemy`, `hero` | The hero lands on an enemy |
| `platformer:hurt` | `hero`, `enemy` | An enemy hurts the hero |
| `platformer:coin` | `coin`, `hero` | The hero takes a coin |
| `platformer:respawn-point` | `point`, `hero` | The hero touches a [respawn point](./make-a-level.md#where-the-hero-comes-back) |
| `platformer:fall` | `hero` | The hero fell out of its level |
| `platformer:respawn` | `hero` | The hero is back there, or at its start |
| `platformer:reload` | `hero` | In dev only: you [saved the level](./make-a-level.md#save-while-the-game-runs), and it is made again |

```ts
import { useHook } from "@gwenjs/core";
import { defineSystem } from "@gwenjs/core/system";

export const CoinCounter = defineSystem("coin-counter", () => {
  let coins = 0;
  useHook("platformer:coin", (_coin, hero) => {
    coins += 1;
    console.log(`${hero} has ${coins} coins`);
  });
});
```

An object of your own game sends the same events with `emit`: a coin that you wrote calls `emit("platformer:coin", coin, hero)`, and the counter above counts it.

## Controls

The entry `@gwenjs/platformer-2d/controls` holds the keys of the hero. Only this entry, the ready hero and `input` of [the line](#in-one-line) need `@gwenjs/input`: a game that reads its own keys writes `modules: { input: false }` in the line, and does not install it.

```sh
pnpm add @gwenjs/input
```

With [the line](#in-one-line), write the keys in `controls`: `platformer({ controls: { left: "KeyA" } })`. Without it, `createPlatformerContext` makes the input context `platformer:controls`. `PlatformerControls` is its option: the keys `left`, `right`, `up`, `down` and `jump`. With no option, the arrows run and climb, and the space bar or the up arrow jumps.

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import { Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";

export default defineConfig({
  modules: [
    physics2d(),
    input({
      contexts: {
        "platformer:controls": createPlatformerContext({
          left: Keys.A,
          right: Keys.D,
          up: Keys.W,
          down: Keys.S,
          jump: [Keys.Space, Keys.W],
        }),
      },
    }),
  ],
});
```

Three actions come out of it: `Move`, from -1 (left) to 1 (right), `Climb`, from -1 (up) to 1 (down), and `Jump`. `Climb` is for a [ladder](./more-moves.md#ladder).

```ts
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { useAction } from "@gwenjs/input";
import { Jump, Move } from "@gwenjs/platformer-2d/controls";

export const ShowKeys = defineSystem("show-keys", () => {
  onUpdate(() => {
    const move = useAction(Move);
    const jump = useAction(Jump);
    console.log(move.value, jump.isPressed);
  });
});
```

Call `useAction` inside `onUpdate`: it reads the current frame, and what you keep never changes.

An action is known by its name: `defineAction("platformer:move", { type: "axis1d" })` in your game is the same action as `Move`. The same goes for `"platformer:jump"` and `"platformer:climb"`.
