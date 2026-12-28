# Enemies and coins

A behaviour is one line in the factory of an actor. You write the actor, its size and its picture; the behaviour gives it its part in the game. `useCoin` is not there yet: until then, a coin of your game sends `platformer:coin` itself.

## Enemies

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement, useStompable, useStomper } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/player";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useStomper(movement, { onHurt: () => movement.teleport(0, 0) });
});

export const Slime = defineActor("slime", () => {
  useKinematicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});
```

The hero falls on the slime: the slime dies, and the hero bounces. Any other touch hurts the hero.

**The hero knows no class of enemy.** It looks at the group of what it touches, then sends an event. So an enemy of your game needs two things: a collider in `Groups.enemy`, and `useStompable`.

`useStomper` is for the hero. `StomperOptions` is the type of its options:

| Option | Default | What it does |
|---|---|---|
| `bounce` | 400 | Upward speed of the hero after a stomp |
| `onHurt(enemy, contact)` | nothing | Your answer to a hurt: a life less, a way back to the start |

`contact.normalX` points toward the hero, from -1 to 1. So this throws it back:

```ts
useStomper(movement, {
  onHurt: (_enemy, contact) => movement.launch({ x: contact.normalX * 300, y: -300 }),
});
```

- An enemy that stays against the hero hurts it once. It hurts it again after the two part.
- Two enemies touched in the same step both count: two events.
- On a slope, a side of 45 degrees or less counts as the top. A steeper one hurts.

### Write your own

`useStompable(fn)` calls `fn` instead of ending the enemy. A boss with three lives:

```ts
import { defineActor, useSelf } from "@gwenjs/core/actor";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { Groups, useStompable } from "@gwenjs/platformer-2d";

export const Boss = defineActor("boss", () => {
  const self = useSelf();
  let lives = 3;
  useKinematicBody();
  useBoxCollider({ w: 80, h: 80, group: Groups.enemy });
  useStompable(() => {
    lives -= 1;
    if (lives === 0) self.release();
  });
});
```

`fn` gets the id of the hero. It runs at the end of the frame: a sound or a score that listens to `platformer:stomp` still finds the enemy where it was. If two heroes land in the same frame, it runs once.

An actor of `Groups.enemy` with no `useStompable` lives: the hero bounces on it for ever.

## Events

| Event | Arguments | When |
|---|---|---|
| `platformer:stomp` | `enemy`, `hero` | The hero lands on an enemy |
| `platformer:hurt` | `hero`, `enemy` | An enemy touches the hero elsewhere |

An event can be sent once more when a replay runs the same step again.
