# Your first platformer

You start from a small game, then you change it: a level, an enemy, and a higher jump. You need [Node](https://nodejs.org) 22.12 or later, and an editor that knows TypeScript, such as VS Code.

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

## Go on

- [Many levels](./many-levels.md): a level of your own, and the door that leads there.
- [Enemies and coins](./enemies-and-coins.md): a boss, a heart, the points of each thing.
- [More moves](./more-moves.md): a double jump, a dash, a ladder.
- [Give it your art](./give-it-your-art.md): your own pictures.
- `npm run build` writes the game in `dist/`: put what it holds at the root of any web server. The lines `[gwen:features]` that it prints are not errors.
