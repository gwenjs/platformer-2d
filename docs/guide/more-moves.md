# More moves

A move is one line in the hero, after `usePlatformerMovement`. The ones you do not import add nothing to your game.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useDoubleJump, usePlatformerMovement, useWallSlide } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useDoubleJump(movement);
  useWallSlide(movement);
});
```

Each move gives back its `settings`: write to one, and the next step reads it. All but the double jump also give `active`, `true` when the move had the last step: for a picture or a sound. `PlatformerMove` is the type of these.

## Double jump

`useDoubleJump(movement)` gives one more jump in the air, ready again at each landing. `platformer:jump` says `"air"`. A hero of a pool comes back with it; a `teleport` in the air does not give it back.

| Setting | By default | What it does |
|---|---|---|
| `extra` | 1 | Jumps in the air before the next landing. 0: none |

`DoubleJumpSettings` is their type. A power that the hero earns starts at 0:

```ts
const doubleJump = useDoubleJump(movement, { extra: 0 });
return { learnDoubleJump: () => void (doubleJump.settings.extra = 1) };
```

It asks only for `airJump` and `onLand`: it works on `createPlatformerMotion` too.

## Wall slide

With `useWallSlide(movement)`, a hero that the player pushes against a wall falls slowly. A jump there goes away from the wall, as high as a jump from the ground.

| Setting | By default | What it does |
|---|---|---|
| `speed` | 80 | The fastest fall along the wall. 0: the hero holds on to it |
| `push` | 300 | Speed away from the wall, at a jump from it |
| `pushTime` | 0.15 | The player steers again this long after that jump. At 0.15, the hero can climb one wall alone; at 0.4, it needs two |

`WallSlideSettings` is their type. Speeds are in world units per second, times in seconds.

- **A wall is what stops the hero**: a block, a tilemap, a crate too.
- The hero knows a wall one step after it pushes against it.
- The jump still works for the `coyoteTime` of the movement after the hero leaves the wall: a player who turns away and then jumps gets it. Each contact with a wall gives one jump.
- A jump from a wall is a full one: a release of the button does not cut it.
- For the slide, a new `x` from `launch` is a hit: it lets go of the wall. To shape the run, an easing or a limit, write `x` of the intent or `settings.run`.

## Dash

With `useDash(movement, { pressed })`, the hero goes fast and straight to the side it faces. `pressed` is the one option you must give: it says `true` at the step of the press only. The kit has no key for it. With `@gwenjs/input`, it is an action of your game:

```ts
// src/controls.ts
import { bind, defineAction, defineInputContext, Keys } from "@gwenjs/input";

export const Dash = defineAction("dash", { type: "button" });
export const myControls = defineInputContext("my-controls", {
  priority: 0,
  bindings: [bind(Dash, Keys.X)],
});
```

List them in `gwen.config.ts`. The keys of the kit stay:

<<< ../../fixtures/four-moves/gwen.config.ts

Then, in the hero:

```ts
const input = usePlayer(); // from "@gwenjs/input"
useDash(movement, { pressed: () => input.action(Dash).isJustTriggered });
```

With a wall slide, the dash can leave the wall. In a slide, the speed of the hero points to the wall, even when the player turns away at the press, unless a hit comes at the same step:

```ts
const slide = useWallSlide(movement);
useDash(movement, {
  pressed: () => input.action(Dash).isJustTriggered,
  side: () => (slide.active ? -movement.velocity.x : movement.facing),
});
```

| Setting | By default | What it does |
|---|---|---|
| `speed` | 720 | Speed of the dash |
| `time` | 0.15 | How long it lasts. The hero goes `speed * time` far, 108 units here, at each frame rate |
| `cooldown` | 0.4 | Time from the start of a dash to the next one |

`DashOptions` is the type of the options, `DashSettings` the one of the settings.

- **It passes no wall**, thin or not, at 30 steps per second too.
- In the air it goes once, and again after a landing.
- It goes where the hero faces. In a slide, that is into the wall. Give `side` to leave it: under 0 is left, over 0 is right.
- What gives the hero another speed ends it: a hit, a spring, a `teleport`.
- A jump pressed in the dash starts at its end, if `jumpBuffer` still keeps it.

## Ladder

With `useLadder(movement)`, a hero climbs what is in `Groups.ladder`. A ladder is a place, not an obstacle:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useStaticBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Ladder = defineActor("ladder", () => {
  useStaticBody();
  useBoxCollider({ w: 40, h: 300, group: Groups.ladder });
});
```

| Setting | By default | What it does |
|---|---|---|
| `speed` | 120 | Speed of the climb, and to the side on the ladder |

`LadderSettings` is their type. The way comes from `y` of the intent, which `usePlayerIntent` reads from `Climb`: the up and down arrows.

- The hero is on the ladder when its **centre** is. A tilemap in `Groups.ladder` is a ladder too.
- Up or down takes it, from the ground or in a fall, not in a rise. On a ladder, the up arrow climbs and does not jump.
- With no key, the hero hangs there: the gravity stops.
- **To leave it**: a jump, or left and right. The space bar jumps, even with the up arrow down. After a jump or a hit, which is any `launch` that gives a speed, the hero takes the ladder again at a new press.
- At the top, the hero stops. To let it walk onto a platform, make the ladder one hero higher than the platform.
- A ladder does not give back the double jump nor the dash: a landing does.

## Who goes first

**The order of your calls changes nothing.** Each move has its own [priority](./move-a-hero.md#your-own-moves):

| Move | Priority | Why there |
|---|---|---|
| `useDash` | -10 | The ladder and the slide take each step: a dash that waits for them does not start |
| `useLadder` | -20 | The player asks for it with a key. A jump from it does not spend the double jump |
| `useWallSlide` | -30 | The slide takes each step: what the player asks for goes before it |
| `useDoubleJump` | -40 | Last: a jump from a wall does not spend it |

A rule of your game has the priority 0, so it goes before all of them: a hero that is stunned does not dash. Give it another number to put it between two moves, -35 for example.
