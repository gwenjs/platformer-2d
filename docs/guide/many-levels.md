# Many levels

`@gwenjs/platformer-2d/world` holds the doors between levels. A game with one level does not import it, and carries none of it.

## A door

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

`Door` is a [ready actor](./ready-actors.md), and `DoorProps` is what it gets: `w` and `h`. Spawn it before the level, as here: the hero is then in front of it.

| Event | Arguments | When |
|---|---|---|
| `platformer:door` | `door`, `hero` | A door opens to a hero: the hero comes in, or `when` turns true |

`WorldHooks` declares this event. TypeScript knows it once one file of the game imports `@gwenjs/platformer-2d/world`, or the ready actors.

A hero that is in the zone when the door is made has just come through: it leaves the door first. So a door on both sides does not send it back.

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
