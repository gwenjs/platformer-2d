# Give it your art

The [ready actors](./ready-actors.md) are boxes. To draw your own hero, write its actor. It says **what it does** and **the side it looks to**, and your code draws it.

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
