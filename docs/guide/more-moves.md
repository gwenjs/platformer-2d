# More moves

A move is one line in the hero, after `usePlatformerMovement`. The ones you do not import add nothing to your game.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useDoubleJump, usePlatformerMovement, useWallSlide } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/player";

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

## Who goes first

**The order of your calls changes nothing.** Each move has its own [priority](./move-a-hero.md#your-own-moves):

| Move | Priority | Why there |
|---|---|---|
| `useWallSlide` | -30 | The slide takes each step: what the player asks for goes before it |
| `useDoubleJump` | -40 | Last: a jump from a wall does not spend it |

A rule of your game has the priority 0, so it goes before all of them: a hero that is stunned does not slide. Give it another number to put it between two moves, -35 for example.
