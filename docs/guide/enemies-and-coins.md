# Enemies and coins

A behaviour is one line in the factory of an actor. You write the actor, its size and its picture; the behaviour gives it its part in the game.

## Enemies

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement, useStompable, useStomper } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useStomper(movement, { onHurt: movement.respawn });
});

export const Slime = defineActor("slime", () => {
  useKinematicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});
```

The hero falls on the slime: the slime dies, and the hero bounces. Any other touch hurts the hero: here, it goes back to its [respawn point](./make-a-level.md#where-the-hero-comes-back).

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

## Back and forth

`usePatrol` moves an actor between two places. It makes the kinematic body of the actor: do not add another one.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";

export const Walker = defineActor("walker", () => {
  usePatrol({ from: 100, to: 400, speed: 80 });
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});

export const Lift = defineActor("lift", () => {
  usePatrol({ from: 0, to: 200, speed: 60, vertical: true });
  useBoxCollider({ w: 160, h: 20, oneWay: true, group: Groups.ground });
});
```

The lift carries the hero, up, down, left or right. With `oneWay`, the hero jumps through it from below.

`PatrolOptions` is the type of its options:

| Option | What it is |
|---|---|
| `from`, `to` | The two ends, in world units: two x, or two y with `vertical`. The centre of the actor turns there. When the length of a step changes, it can go past by a part of a step |
| `speed` | In world units per second. Below 0, it goes to `from` first |
| `vertical` | `true`: up and down. Default: left and right |

It gives the body: `body.velocity.x` says which side a walker looks at.

## Coins

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useCoin } from "@gwenjs/platformer-2d";

export const Coin = defineActor("coin", () => {
  useCoin({ w: 30, h: 30 });
});
```

A hero that touches the coin takes it: `platformer:coin` is sent, and the coin ends, or goes back to its pool. `useCoin` makes the zone of `w` by `h` units around the actor: do not add a collider of your own.

- **A hero is any actor with a collider in `Groups.hero`**, moved by the kit or by your game. A crate, an enemy or a floor takes nothing, even a crate with no group at all.
- **Give a group to each collider of the hero.** A hero with a second one, such as the zone of an attack, takes nothing when that one has no group: use `Groups.prop` for it.
- The zone does not turn with the actor.
- A coin is taken once in its life. If two heroes touch it in the same step, one of them has it.

### Write your own

`onTake` replaces the end of the coin. `CoinOptions` is the type of the options. A heart that gives a life, then ends:

```ts
import { defineActor, useSelf } from "@gwenjs/core/actor";
import type { EntityId } from "@gwenjs/core";
import { useCoin } from "@gwenjs/platformer-2d";

export const Heart = defineActor("heart", (props: { heal: (hero: EntityId) => void }) => {
  const self = useSelf();
  useCoin({
    w: 24,
    h: 24,
    onTake: (hero) => {
      props.heal(hero);
      self.release();
    },
  });
});
```

It still sends `platformer:coin`, so a counter of coins counts it.

## Score

```ts
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { useScore } from "@gwenjs/platformer-2d";

export const ShowScore = defineSystem("show-score", () => {
  const score = useScore({ coin: 10, stomp: 100 });
  onUpdate(() => {
    document.title = `Score ${score.points}`;
  });
});
```

`useScore` counts the points of the scene, and gives them. `ScoreOptions` says what each thing is worth:

| Option | Default | Points for |
|---|---|---|
| `coin` | 1 | `platformer:coin` |
| `stomp` | 0 | `platformer:stomp` |

- It listens to the events, so it needs no physics: a coin of your own that sends `platformer:coin` counts too.
- `Score` is the store that holds the points. `useStore(Score)`, from `@gwenjs/core/store`, reads and writes them anywhere in the scene, without counting.
- Each scene starts at 0. In a [world](./many-levels.md#what-stays), the score goes on from one level to the other. For another score of the whole game, listen to the events in a store of your own.
- Called twice in a scene, it counts once: the options of the first call are the ones that count. It counts until the scene ends, even when a caller is paused or ends.
- A replay that runs a step again can send its events again: the points of that step then count twice.

### On the screen

`ScoreText` shows the points at the top left of the screen: `SCORE 0`. Give it to your level:

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel, useScore } from "@gwenjs/platformer-2d";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  useScore({ coin: 10, stomp: 100 });
  usePlatformerLevel(cave, { hero: Hero, block: Block, score: ScoreText });
});
```

- It counts by itself: without the line `useScore`, a coin is worth 1 and an enemy 0.
- It needs no physics and no level: `useActor(ScoreText).spawn()` works in any scene.
- It writes with `#gwen/hud`, an entry that a renderer such as `@gwenjs/renderer-html` gives. With no renderer in `modules`, the build stops at this name. A game that does not import `@gwenjs/platformer-2d/hud` never asks for it.
- For another colour or another font, write CSS. With `@gwenjs/renderer-html`, the text has the attribute `data-gwen-hud`:

```css
[data-gwen-hud="score"] {
  color: gold;
}
```

- For other words or another corner, write your own actor:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { onRender } from "@gwenjs/core/system";
import { useScore } from "@gwenjs/platformer-2d";
import { useHudText } from "@gwenjs/renderer-html/hud";

export const Coins = defineActor("coins", () => {
  const score = useScore();
  const text = useHudText("coins", "top-right");
  onRender(() => text.set(`${score.points} coins`));
});
```

## Events

| Event | Arguments | When |
|---|---|---|
| `platformer:stomp` | `enemy`, `hero` | The hero lands on an enemy |
| `platformer:hurt` | `hero`, `enemy` | An enemy touches the hero elsewhere |
| `platformer:coin` | `coin`, `hero` | The hero takes a coin |

An event can be sent once more when a replay runs the same step again.
