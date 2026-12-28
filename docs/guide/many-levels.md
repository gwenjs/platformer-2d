# Many levels

`@gwenjs/platformer-2d/world` holds a world: levels, and the doors between them. A game with one level does not import it, and carries none of it.

## Two levels and a door

A `WorldLevel` is a [level](./make-a-level.md) with `places`: a name, and where the centre of the hero arrives.

```ts
// src/levels/forest.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const forest = {
  hero: { at: [0, 480] },
  places: { gate: [300, 480] },
  blocks: [{ at: [250, 520], w: 700, h: 40 }],
} satisfies WorldLevel;
```

```ts
// src/world.ts
import { defineWorld } from "@gwenjs/platformer-2d/world";
import { cave } from "./levels/cave";
import { forest } from "./levels/forest";

export const world = defineWorld({
  start: "cave",
  levels: { cave, forest },
  doors: [{ from: "cave", at: [600, 270], to: "forest", place: "gate" }],
});
```

```ts
// src/scenes/Level.ts
import { defineScene } from "@gwenjs/core/scene";
import { Block, Door } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useWorldLevel } from "@gwenjs/platformer-2d/world";
import { world } from "../world";

export const Level = defineScene("Level", () => {
  useWorldLevel(world, { hero: Hero, block: Block, door: Door });
});
```

`defineWorld` gives a `World`, and `useWorldLevel` plays one level of it. It is `usePlatformerLevel` for a world: `WorldActors` are the actors of its levels, with a `door`. It returns the same, with the name of the `level`. A `WorldDoor` has:

| Key | What it says |
|---|---|
| `from`, `at` | Its level, and its centre there |
| `to`, `place` | Where it leads. With no `place`: the start of the hero of that level |
| `w`, `h` | Its size. Default 40 by 60 |

One scene, `"Level"`, is for all the levels. `scene: "Play"` gives another name. `scenes: { cave: "Boss" }` gives a level its own scene: call `useWorldLevel` there too.

A wrong name is a type error, when TypeScript knows the names. It does not know them in a JSON file: take `start` from the file too, or TypeScript refuses the doors of the file. There, a wrong name is an error when the game starts, in dev: [`PLATFORMER:WORLD_INVALID`](../api/errors.md#platformer-world-invalid). Nor does it know them in a level written `const forest: WorldLevel`: write `satisfies`, as above.

To change level, use a door. Until [gwen#2103](https://github.com/gwenjs/gwen/issues/2103), a move by hand to the scene of a level is [refused](../api/errors.md#platformer-world-move) when it asks for another level than the one there, the start too: go to a scene with no level first, such as a menu, with `scenes.replace("Menu", undefined, { clearHistory: true })`. The next `scenes.replace("Level")` is then the start.

## A door with no world

`useDoor` makes a door of an actor. When a hero touches it, it emits `platformer:door`: your scene then goes where you want, with the navigator of GWEN.

```ts
import { useHook } from "@gwenjs/core";
import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, useScenes } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Door } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";

export const Cave = defineScene("Cave", () => {
  const scenes = useScenes();
  const door = useActor(Door);
  onEnter(() => void door.spawn({ w: 40, h: 60 }, { at: [600, 270] }));
  usePlatformerLevel(cave, { hero: Hero, block: Block });
  useHook("platformer:door", () => void scenes.replace("Forest"));
});
```

`Door` is a [ready actor](./ready-actors.md), and `DoorProps` is what it gets: `w` and `h`, and in a world `to` and `place`. Spawn it before the level, as here: the hero is then in front of it.

| Event | Arguments | When |
|---|---|---|
| `platformer:door` | `door`, `hero` | A door opens to a hero: the hero comes in, or `when` turns true |

`WorldHooks` declares this event. TypeScript knows it once one file of the game imports `@gwenjs/platformer-2d/world`, or the ready actors.

A hero that arrives in an open door is not sent back: it leaves the door first. So two doors can lead to each other.

## A door with a key

Write your own actor. `DoorOptions` are the options of `useDoor`: `w` and `h` are the size of the zone, and `when` says if the door is open. It is asked at each step, for each hero in the zone, so the door can open later: when the player presses a button, for example.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useDoor } from "@gwenjs/platformer-2d/world";
import { bag } from "../bag";

export const Gate = defineActor("gate", () => {
  useDoor({ w: 40, h: 60, when: () => bag.keys > 0 });
});
```
