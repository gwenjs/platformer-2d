# Give it your art

The [ready actors](./ready-actors.md) are boxes. Give each one a picture, with one line.

## Pictures for the ready actors

The pictures come from `@gwenjs/sprite`: a picture, or a sheet with a clip for each state.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy } from "@gwenjs/platformer-2d/actors";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { defineSheet, image, sprite } from "@gwenjs/sprite";
import brick from "../art/brick.png";
import hero from "../art/hero.png";
import slime from "../art/slime.png";
import { cave } from "../levels/cave";

const knight = defineSheet({
  image: hero,
  frame: [20, 20],
  columns: 4,
  w: 40,
  h: 40,
  clips: {
    idle: { frames: [0, 1], fps: 2 },
    run: { frames: [2, 3, 4, 5], fps: 12 },
    jump: { frames: [6] },
    fall: { frames: [7] },
  },
});

export const Level = defineScene("Level", () => {
  usePlatformerLooks({
    hero: sprite(knight),
    enemy: image(slime),
    block: image(brick, { repeat: [20, 20] }),
  });
  usePlatformerLevel(cave, { hero: Hero, block: Block, enemy: Enemy, coin: Coin });
});
```

`usePlatformerLooks` is for the scene that calls it, before or after the level. `PlatformerLooks` is the type of what it takes:

| Look | Its states | Size that it gets |
|---|---|---|
| `hero` | `"idle"`, `"run"`, `"jump"`, `"fall"` | 20 by 40 |
| `enemy` | `"walk"`. It faces the way it goes, and right when it goes up and down | 40 by 40 |
| `coin` | `"idle"` | 30 by 30 |
| `platform` | `"idle"` | The one of the level |
| `respawn` | `"idle"` | The one of the level: 40 by 60 |
| `door` | `"idle"` | The one that you give it |
| `block` | `"idle"`. Each block is drawn on its own, at its size | The one of the level |

- An actor with no look stays a box. An actor of your own takes one with [`useActorLook`](#your-own-actor-with-these-looks).
- **A clip that is missing is a type error.** Give the state another clip: `sprite(slimes, { walk: "run" })`.
- **A level starts when its pictures are there**, and the ones of other levels are not loaded. A picture that does not load stops the level, with the error `CORE:SCENE_PRELOAD_FAILED`.
- With `repeat`, a brick has the same size in a wall of any size.
- A second call adds its looks to the first one: one call for what your levels share, one for this level.
- It needs a renderer that draws pictures, such as `@gwenjs/renderer-html`. A game that does not import `@gwenjs/platformer-2d/looks` loads none.

A look can be a function of yours: see [A look](#a-look).

## Your own hero

To draw your own hero, write its actor. It says **what it does** and **the side it looks to**, and your code draws it.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBox } from "#gwen/visual";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useHeroSubject, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const size = { w: 20, h: 40 };
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ ...size, group: Groups.hero });

  const subject = useHeroSubject(movement, size);
  const body = useBox({ ...size, color: "#2a9d8f" });
  onUpdate(() => body.set({ color: subject.state === "fall" ? "#e76f51" : "#2a9d8f" }));
});
```

`#gwen/visual` is the renderer in `modules` of your `gwen.config.ts`, whichever it is. Call `useHeroSubject` after the movement and the moves. It gives a `LookSubject`, what a look reads:

| Field | What it says |
|---|---|
| `state` | A `HeroState`: `"idle"`, `"run"`, `"jump"` or `"fall"` |
| `facing` | -1, left, or 1, right |
| `w`, `h`, `order` | What you gave. `order` is the place among the others, and you can leave it out |

Read it at each step: the object stays the same, and its fields change.

## Your own actor, with these looks

`useActorLook` draws your actor with the look that its scene gives to `usePlatformerLooks`, under the name you ask. Replace a ready actor with yours, and its picture stays:

```ts
import { useActorLook } from "@gwenjs/platformer-2d/looks";

useActorLook("hero", useHeroSubject(movement, size), { color: "#2a9d8f" });
useActorLook("coin", { w: 30, h: 30, state: "idle", facing: 1 }, { color: "#ffd166", round: true });
```

- The names and their states are the ones of [`PlatformerLooks`](#pictures-for-the-ready-actors). Another name is a type error: for an actor that is not in this list, call its look yourself, `image(boss)({ w: 80, h: 80, state: "idle", facing: 1 })`.
- A hero with [a state for a move](#a-state-for-a-move) has more states than the look of the scene draws. Call its look yourself.
- When the scene gives no look for this name, the actor is a box of the size of its subject, in the colour you give.
- Call it in the factory of the actor. Out of an actor, it is the error `CORE:OUTSIDE_ACTOR_CONTEXT`.

## What the states mean

They come from how the hero **moves**, not from the keys.

- A hero that the player pushes against a wall is `idle`: it does not run.
- `jump` is any way up: a jump, a spring, the bounce on an enemy. `fall` is any way down.
- No state blinks: each one lasts 0.05 s or more, in a jump under a low ceiling too. A hero that loses the ground, or is stopped, for less than that keeps its state. So a state shows up to 0.05 s late when another one has just begun, and a move shorter than that may not show.
- `facing` is the way the hero goes, and stays when it stops. In a jump from a wall, it looks away from the wall, even with the key still to the wall. `movement.facing` is the side that the player asks for.
- A platform that carries the hero back as fast as it runs makes it `idle`: it stays in place.

## A state for a move

Give each [move](./more-moves.md) that has a picture, under the name you want. It is the state while the move is active, [0.05 s late at most](#what-the-states-mean):

```ts
const slide = useWallSlide(movement);
const climb = useLadder(movement);
const subject = useHeroSubject(movement, { w: 20, h: 40, moves: { slide, climb } });
// subject.state: "idle" | "run" | "jump" | "fall" | "slide" | "climb"
```

A move that you do not give is a `run`, a `jump` or a `fall`, so four pictures are enough for every hero. `HeroSubjectOptions` is the type of the options.

## A look

A look is a function that draws a subject. `Look` is its type, with the states it can draw. TypeScript stops you when one is not there:

```ts
import type { Look } from "@gwenjs/platformer-2d";

declare const knight: Look<"idle" | "run" | "jump">;
knight(subject); // Error: this look does not know "fall".
```

It runs once, in the factory of the actor: it can call `useBox`, `onUpdate` or anything of one renderer. `usePlatformerLooks({ hero: myLook })` gives it to the ready hero.
