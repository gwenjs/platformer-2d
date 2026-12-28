# Ready actors

A hero, a door and five actors that play a [level](./make-a-level.md), with no picture: each one is drawn as a box of its size. So you play your level before you have any art.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d @gwenjs/input @gwenjs/renderer-html
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  modules: [
    physics2d(),
    input({ contexts: { "platformer:controls": createPlatformerContext() } }),
    rendererHtml(),
  ],
});
```

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Platform, enemy: Enemy, coin: Coin });
});
```

| Actor | What it is | Colour | Props |
|---|---|---|---|
| `Hero` | 20 by 40 units. Runs and jumps with the [keys of the kit](./getting-started.md#controls), and kills an enemy it lands on. An enemy that hurts it sends it back to its last respawn point, or to its start | green | `HeroProps` |
| `Block` | A floor or a wall. One actor holds many boxes | brown | `BlockProps` |
| `Platform` | Goes back and forth, and carries the hero, who jumps through it from below | orange | `PlatformProps` |
| `Enemy` | 40 by 40 units. Goes back and forth, hurts the hero, and dies when the hero lands on it | red | `EnemyProps` |
| `Coin` | 30 by 30 units, round. A hero takes it once | yellow | none |
| `RespawnPoint` | The size of the level, or 40 by 60. A hero that touched it [comes back there](./make-a-level.md#where-the-hero-comes-back) | light green | `RespawnPointProps` |
| `Door` | For a game with [many levels](./many-levels.md): it tells when a hero goes through it | light brown | `DoorProps` |

- `useActor(Coin).spawn({ at: [500, 160] })` makes one with no level. The [props](./make-a-level.md#what-your-actors-get) are the ones of a level.
- The six work with any hero that has a collider in `Groups.hero`. To kill an enemy or be hurt by it, your hero needs `useStomper`.
- **They need a renderer.** They draw with `#gwen/visual`, an entry that a renderer such as `@gwenjs/renderer-html` gives. With no renderer in `modules`, the build stops at this name. A game that does not import them needs none.
- The [score on the screen](./enemies-and-coins.md#on-the-screen), `ScoreText`, is ready too. It is in `@gwenjs/platformer-2d/hud`, and it needs a renderer that gives `#gwen/hud`.
- With one level, a hero that falls out of it falls for ever: close the level with blocks, or [bring it back](./make-a-level.md#where-the-hero-comes-back). A [world](./many-levels.md#what-stays) brings it back itself.

## Change one

For a picture or another colour, [give it a look](./give-it-your-art.md). An actor has no option for its size. Each one is the behaviours of [enemies and coins](./enemies-and-coins.md) with a collider, in less than 15 lines, so write your own instead. An enemy twice as wide:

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
