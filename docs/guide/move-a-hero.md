# Move a hero

Run, late jump, early jump and short jump are what makes a platform game feel right. The kit holds them in one small calculation, `createPlatformerMotion`. It imports nothing: you say if the hero is on the ground, it says how fast the hero goes.

## The settings

Speeds are in world units per second, times in seconds. +y is down.

| Setting | Default | What it does |
|---|---|---|
| `run` | 240 | Speed of the run |
| `jump` | 600 | Upward speed at the start of a jump |
| `gravity` | 1500 | What pulls the hero down, in units per second squared |
| `coyoteTime` | 0.1 | A jump still works this long after a ledge. 0: never |
| `jumpBuffer` | 0.1 | A press this long before the floor still jumps. 0: never |
| `shortJump` | 0.5 | Part of the upward speed kept when the button is released early. 1: every jump is full |

`PlatformerMotionSettings` is their type. Give the ones you want, and change one while the game runs: the next step reads it.

```ts
const motion = createPlatformerMotion({ run: 300 });
motion.settings.jump = 700; // the next jump
```

### How high does it jump?

For a jump of `h` units, write the speed from the gravity:

```ts
const gravity = 1500;
const h = 120;
const motion = createPlatformerMotion({ gravity, jump: Math.sqrt(2 * gravity * h) });
```

The hero goes a little higher, by half a step of the first speed: 125 units here, at 60 steps per second.

## The motion alone

Use it when your game has its own collisions: a grid of tiles, for example. `@gwenjs/physics2d` stays installed, as the kit needs it, but the game you build does not hold it.

```ts
import { defineActor, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { createPlatformerMotion } from "@gwenjs/platformer-2d";
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** It runs to the right for ever. A player, an AI or a replay has the same shape. */
const intent: PlatformerIntent = { x: 1, jumpPressed: false, jumpHeld: false };
const FLOOR = 300;

export const Runner = defineActor("runner", () => {
  const place = useTransform();
  const motion = createPlatformerMotion();
  motion.onLand(() => console.log("on the floor"));
  let x = 0;
  let y = 0;
  onUpdate((dt) => {
    motion.step(dt, intent, y >= FLOOR);
    x += motion.velocity.x * dt;
    y = Math.min(y + motion.velocity.y * dt, FLOOR);
    place.setPosition(x, y);
  });
});
```

`PlatformerIntent` is what moves the hero at a step: `x` from -1, left, to 1, right; `jumpPressed`, true at the step of the press only; `jumpHeld`.

`PlatformerMotion` is what you get:

| Member | What it does |
|---|---|
| `step(dt, intent, onGround)` | Runs one step. Then move the hero by `velocity * dt`. With a `dt` of 0, as in a pause, it does nothing, and a press there is lost |
| `velocity`, `facing` | The speed, and the last side: -1 or 1 |
| `bump()` | The hero hit a ceiling: the rise stops |
| `stop()` | The hero is somewhere else: no speed, no jump under way |
| `onJump(fn)`, `onLand(fn)` | Called at a jump, and each time the hero touches the ground, the first time too |
