# Move a hero

One line gives a hero that runs and jumps, on the character controller of `@gwenjs/physics2d`:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  usePlatformerMovement({ intent: usePlayerIntent(), run: 300 });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});
```

`intent` says what moves the hero. It is the only option you must give: without it, TypeScript stops you. `usePlayerIntent` reads the [controls](./getting-started.md#controls) of the kit, for the first player or for the one whose number you give.

For several players, set `players` in `input()`. They all start with the same keys: `activateContext` and `deactivateContext` of a player in `@gwenjs/input` give it its own. That second set is a `defineInputContext` with a name of your game, bound to `Move`, `Jump` and `Climb`, and added to `contexts` under that name. A second `createPlatformerContext` does not work: it has the same name.

## Your own keys, or no player at all

`intent` is a function, read once for each step. An AI, a replay or a cutscene is one too.

```ts
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

const down = new Set<string>();
addEventListener("keydown", (event) => down.add(event.code));
addEventListener("keyup", (event) => down.delete(event.code));

let held = false;
export function myKeys(): PlatformerIntent {
  const jump = down.has("KeyW");
  const jumpPressed = jump && !held;
  held = jump;
  return { x: Number(down.has("KeyD")) - Number(down.has("KeyA")), jumpPressed, jumpHeld: jump };
}
```

| Field of `PlatformerIntent` | What it says |
|---|---|
| `x` | From -1, left, to 1, right |
| `jumpPressed` | `true` at the step of the press only |
| `jumpHeld` | `true` as long as the button is down |
| `y` | From -1, up, to 1, down, as in the world. You can leave it out: only a ladder reads it |

## In the world

- The hero stops at once under a ceiling, and stops at a wall. It does not climb a step, even a small one.
- It walks up and down a slope up to 45 degrees. On a steep way down, a hero faster than the default can leave the ground for a moment when the game runs at 30 steps per second.
- A platform with a kinematic body carries it.
- **It does not push a crate.** A dynamic body stops it like a wall, and does not move. Jump on it.
- The gravity of `physics2d()` does not pull it: the character moves by its own speed. `platformer({ gravity })` sets both. In a game without this line, set `gravity` here too when you change the one of the world.
- From an actor pool, it comes back with no speed. It keeps its last side, and the settings you changed.

`usePlatformerMovement` gives a `PlatformerMovement`. `PlatformerMovementOptions` is the type of its options.

| Member | What it is |
|---|---|
| `settings` | The [settings](#the-settings). Write to one: the next step reads it |
| `velocity`, `facing`, `grounded` | The speed, the last side (-1 or 1), and if it stands on the ground |
| `teleport(x, y)` | Puts the hero at a place, with no speed |
| `respawn()` | Puts the hero back at the last [respawn point](./make-a-level.md#where-the-hero-comes-back) it touched, or at its start, with no speed |
| `launch`, `airJump`, `takeOver`, `onLand` | [Your own moves](#your-own-moves) |
| `body` | The character of `@gwenjs/physics2d`: `body.groundEntity`, `body.onMeet`. To move it, use the `teleport` above |

It sends the [events](./getting-started.md#events) `platformer:jump` and `platformer:land`.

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
const movement = usePlatformerMovement({ intent, run: 300 });
movement.settings.jump = 700; // the next jump
```

To set all the heroes of a game, write the settings in the [line of the kit](./getting-started.md#in-one-line): `platformer({ gravity: 900 })`. A game that does not have this line gives them to the plugin `PlatformerPlugin`:

```ts
// gwen.config.ts
plugins: [
  {
    src: "@gwenjs/platformer-2d",
    export: "PlatformerPlugin",
    options: { gravity: 900 },
  },
],
```

A wrong name or a wrong value stops the build with the line, and the game in dev with the plugin. A setting is read from the kit, then the game, then the [world](./many-levels.md), the [level](./make-a-level.md#the-settings-of-a-level) and the hero: the last one wins.

### How high does it jump?

For a jump of `h` units, write the speed from the gravity:

```ts
const gravity = 1500;
const h = 120;
usePlatformerMovement({ intent, gravity, jump: Math.sqrt(2 * gravity * h) });
```

The hero goes a little higher, by half a step of the first speed: 125 units here, at 60 steps per second.

## Your own moves

The kit has [ready moves](./more-moves.md): look there first. A second `onUpdate` that writes the speed fights with the first one. Give your move to the movement: it runs at the right moment of the step.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";
import { dashPressed } from "../keys";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });

  // A double jump.
  let jumps = 1;
  movement.onLand(() => {
    jumps = 1;
  });
  movement.airJump(() => jumps-- > 0);

  // A dash of 0.15 s, straight.
  let dash = 0;
  movement.takeOver(({ dt, velocity }) => {
    if (dashPressed()) dash = 0.15;
    dash -= dt;
    if (dash <= 0) return false;
    velocity.x = movement.facing * 900;
    velocity.y = 0;
    return true;
  });

  return {
    // A hit throws the hero back. A spring is `launch({ y: -900 })`.
    hit: (side: -1 | 1) => movement.launch({ x: side * 300, y: -300 }),
  };
});
```

| Member | What it does |
|---|---|
| `launch({ x, y })` | Gives a speed, from anywhere: between two steps, in `onLand` or in a rule. With `y: -600`, the hero goes as high as with a jump of 600, and a release of the button does not cut it. With `x`, the player does not steer before the hero lands or jumps. On the ground, `x` with no upward `y` lasts one step: a conveyor calls it at each step. A press in the air after it is an air jump, at the speed of a jump |
| `airJump(rule, priority?)` | Asks `rule` when the player wants a jump with no ground. `true` jumps, at `settings.jump`, or at the speed that the rule gave to `launch`: a wall jump. After a `false`, it asks again as long as `jumpBuffer` keeps the press |
| `takeOver(rule, priority?)` | Asks `rule` at each step, before the run and the gravity. After `true`, the speed is the one that the rule wrote. Write both `x` and `y`, as the dash above: it then swallows a `launch` from outside, or from a rule before it. One that the rule does not write keeps its speed, the one of a `launch` too |
| `onLand(fn)` | Calls `fn` each time the hero touches the ground |

A rule is a `PlatformerRule`. It gets a `PlatformerStep`: `dt`, `intent`, `velocity`, `grounded`. It is the same object at each step: copy it to keep it. **The first rule that answers `true` wins**, and the next ones are not asked.

`priority` says who is asked first: the highest. It is 0 when you give none. Two rules of the same one are asked in the order you added them. Without it, a wall slide that you add before a dash takes each step, and the dash never hears its button.

A step runs in this order: intent, late and early jump, `takeOver`, run and gravity, jump from the ground, `airJump`, cut of a short jump, move.

## The motion alone

Run, late jump, early jump and short jump are one small calculation, `createPlatformerMotion`. It imports nothing: you say if the hero is on the ground, it says how fast the hero goes.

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

`PlatformerMotion` is what you get:

| Member | What it does |
|---|---|
| `step(dt, intent, onGround)` | Runs one step. Then move the hero by `velocity * dt`. With a `dt` of 0, as in a pause, it does nothing, and a press there is lost |
| `velocity`, `facing` | The speed, and the last side: -1 or 1 |
| `bump()` | The hero hit a ceiling: the rise stops |
| `stop()` | The hero is somewhere else: no speed, no jump under way |
| `launch`, `airJump`, `takeOver` | [Your own moves](#your-own-moves), the same as above |
| `onJump(fn)`, `onLand(fn)` | Called at a jump, and each time the hero touches the ground, the first time too |
