# More moves

A move is one line in the hero, after `usePlatformerMovement`. The ones you do not import add nothing to your game.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useDoubleJump, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/player";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useDoubleJump(movement);
});
```

Each move gives back its `settings`: write to one, and the next step reads it.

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

## Who goes first

**The order of your calls changes nothing.** Each move has its own [priority](./move-a-hero.md#your-own-moves):

| Move | Priority | Why there |
|---|---|---|
| `useDoubleJump` | -40 | Last: a jump that comes from something else does not spend it |

A rule of your game has the priority 0, so it goes before all of them. Give it another number to put it after one, -50 for example.
