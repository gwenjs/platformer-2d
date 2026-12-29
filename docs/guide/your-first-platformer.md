# Your first platformer

You start from a small game, then you change it: a level, an enemy, a second level with its door, and an enemy of your own. You need [Node](https://nodejs.org) 22.12 or later, and an editor that knows TypeScript, such as VS Code.

## Make the game

The kit is not published yet: this command works from the first release.

```sh
npx @gwenjs/cli init my-game --preset platformer-2d
cd my-game
npm install
npm run dev
```

Open `http://localhost:3000`. The left and right arrows run, and the space bar jumps. Take the coins, jump on the slime, and go through the door.

Leave the game open, and open the folder `my-game` in your editor. Each time you save a file, the game shows it at once.

The kit is one line of `gwen.config.ts`: `platformer()` brings the physics, the camera, the keys and the renderer. Its [options](./getting-started.md#in-one-line) change them: with `platformer({ gravity: 900 })`, each jump is higher.

## Your first level

A level is a list of places. Put this in `src/levels/meadow.ts`, in place of all that it holds:

```ts
// src/levels/meadow.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const meadow = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [700, 600], w: 1700, h: 600 },
    { at: [300, 220], w: 120, h: 40 },
    { at: [500, 140], w: 120, h: 40 },
  ],
  coins: [
    [300, 170],
    [500, 90],
  ],
} satisfies WorldLevel;
```

- `at` is the centre of a thing, `[x, y]`. A larger `x` is more to the right, and a larger `y` is **lower**.
- The first block is the ground. Its centre is at 600 and it is 600 high, so its top is at 300. The hero is 40 high: at 280, its feet are on the ground.
- The two other blocks are steps. A jump goes about 125 up: the first step is 100 above the ground, and the second one 80 above the first.

Move a coin, and save. Then write `coin` in place of `coins`: your editor underlines it, and says which name it knows. Write `coins` again.

## An enemy, and a higher jump

An enemy goes back and forth, `from` one x `to` another one. `speed` is in units each second. The slime hurts the hero from the side: the hero is then back at its start. A jump on the head of the slime beats it.

```ts
// src/levels/meadow.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const meadow = {
  hero: { at: [0, 280], jump: 700 },
  blocks: [
    { at: [700, 600], w: 1700, h: 600 },
    { at: [300, 220], w: 120, h: 40 },
    { at: [500, 140], w: 120, h: 40 },
  ],
  enemies: [{ at: [900, 280], from: 800, to: 1200, speed: 60 }],
  coins: [
    [300, 170],
    [500, 90],
  ],
} satisfies WorldLevel;
```

`jump` is the speed of a jump: 600 when you do not write it. With 700, the hero goes about 170 up. [Move a hero](./move-a-hero.md#the-settings) has the other settings.

## A second level

Make a new file, `src/levels/tower.ts`. Its blocks are the steps of a tower, with a hole between two steps: a hero that falls there is back at its start. The jump is the one of the kit again, because the 700 is for the hero of the meadow only.

```ts
// src/levels/tower.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const tower = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [100, 600], w: 400, h: 600 },
    { at: [460, 560], w: 160, h: 680 },
    { at: [700, 520], w: 160, h: 760 },
    { at: [1060, 480], w: 400, h: 840 },
  ],
  coins: [
    [460, 180],
    [700, 100],
  ],
} satisfies WorldLevel;
```

No door leads there yet. `src/world.ts` holds the levels and their doors. Put this in place of all that it holds:

```ts
// src/world.ts
import { defineWorld } from "@gwenjs/platformer-2d/world";
import { cave } from "./levels/cave";
import { meadow } from "./levels/meadow";
import { tower } from "./levels/tower";

export const world = defineWorld({
  start: "meadow",
  levels: { meadow, tower, cave },
  doors: [
    { from: "meadow", at: [1500, 270], to: "tower" },
    { from: "tower", at: [1200, 30], to: "cave" },
    { from: "cave", at: [1460, 270], to: "meadow" },
  ],
});
```

Go through the door of the meadow: you are in your tower. A wrong name in `from` or `to` is underlined, as in a level. [Many levels](./many-levels.md) says more: a place to arrive, what stays from one level to the other, an animation on the way.

## An enemy of your own

The slime is an actor of the kit. An actor of yours does what you want: this bat is beaten with two jumps, and turns red after the first one. Make a new file, `src/actors/Bat.ts`:

```ts
// src/actors/Bat.ts
import { useBox } from "#gwen/visual";
import { defineActor, useSelf } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";
import type { EnemyProps } from "@gwenjs/platformer-2d";

export const Bat = defineActor("bat", (props: EnemyProps) => {
  const self = useSelf();
  const size = { w: 40, h: 30 };
  const picture = useBox({ ...size, color: "#3d348b" });
  usePatrol(props);
  useBoxCollider({ ...size, group: Groups.enemy });

  let lives = 2;
  useStompable(() => {
    lives -= 1;
    picture.set({ color: "#e63946" });
    if (lives === 0) self.release();
  });
});
```

- `props` is what the level says of an enemy: `from`, `to` and `speed`. `usePatrol` makes the body of the bat, and moves it with them.
- `useBoxCollider` is its shape: what the hero touches. The group `enemy` lets it hurt the hero.
- `useStompable` runs your code each time the hero lands on it.
- `useBox` draws a box, and `picture.set` changes its colour.

Then give it to the scene, where `Enemy` was. Put this in `src/scenes/Level.ts`, in place of all that it holds:

```ts
// src/scenes/Level.ts
import { use2DCamera } from "@gwenjs/camera2d";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin, Door, Platform } from "@gwenjs/platformer-2d/actors";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useWorldLevel } from "@gwenjs/platformer-2d/world";
import { useHudText } from "@gwenjs/renderer-html/hud";
import { Bat } from "../actors/Bat";
import { looks } from "../looks";
import { sounds } from "../sounds";
import { world } from "../world";
import "../style.css";

export const Level = defineScene("Level", (self) => {
  usePlatformerLooks(looks);
  usePlatformerSounds(sounds);
  const { hero, cameraBounds } = useWorldLevel(world, self, {
    hero: Hero,
    block: Block,
    platform: Platform,
    enemy: Bat,
    coin: Coin,
    door: Door,
    score: ScoreText,
  });
  useHudText("keys", "top-right").set("Arrows: run\nSpace: jump");

  const camera = use2DCamera({ bounds: cameraBounds });
  onEnter(() => camera.follow(hero.entityId));
});
```

All the enemies of your levels are bats now. Jump on one, twice.

## Go on

- [Enemies and coins](./enemies-and-coins.md): a boss, a heart, the points of each thing.
- [More moves](./more-moves.md): a double jump, a dash, a ladder.
- [Give it your art](./give-it-your-art.md): your own pictures.
- `npm run build` writes the game in `dist/`: put what it holds at the root of any web server. The lines `[gwen:features]` that it prints are not errors.

## Licence

The code of this page is under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), like the game that you start from: use it for anything, with no condition. The kit that it imports is under MPL-2.0. Your game is yours: give it the licence that you want.
