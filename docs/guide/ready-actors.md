# Ready actors

Four actors that play a [level](./make-a-level.md). Each one is the behaviours of [enemies and coins](./enemies-and-coins.md) with a collider, in less than 15 lines. You write the hero.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { Hero } from "../actors/Hero";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Platform, enemy: Enemy, coin: Coin });
});
```

| Actor | What it is | Props |
|---|---|---|
| `Block` | A floor or a wall. One actor holds many boxes | `BlockProps` |
| `Platform` | Goes back and forth, and carries the hero, who jumps through it from below | `PlatformProps` |
| `Enemy` | 40 by 40 units. Goes back and forth, hurts the hero, and dies when the hero lands on it | `EnemyProps` |
| `Coin` | 30 by 30 units. A hero takes it once | none |

- `useActor(Coin).spawn({ at: [500, 160] })` makes one with no level. The [props](./make-a-level.md#what-your-actors-get) are the ones of a level.
- They work with any hero that has a collider in `Groups.hero`. To kill an enemy or be hurt by it, the hero needs `useStomper`.
- They have no picture: the kit does not draw.

## Change one

An actor has no option for its size or its look. Write your own instead: it is as short. An enemy twice as wide:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";
import type { EnemyProps } from "@gwenjs/platformer-2d";

export const Tank = defineActor("tank", (props: EnemyProps) => {
  usePatrol(props);
  useBoxCollider({ w: 80, h: 40, group: Groups.enemy });
  useStompable();
});
```
