# Many levels

`@gwenjs/platformer-2d/world` holds a world: levels, and the doors between them. A game with one level does not import it, and carries none of it.

## Two levels and a door

A `WorldLevel` is a [level](./make-a-level.md) with `places`: a name, and where the centre of the hero arrives.

```ts
// src/levels/forest.ts
import { platformerLevel } from "@gwenjs/platformer-2d";

export const forest = platformerLevel({
  hero: { at: [0, 480] },
  places: { gate: [300, 480] },
  blocks: [{ at: [250, 520], w: 700, h: 40 }],
});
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

export const Level = defineScene("Level", (self) => {
  useWorldLevel(world, self, { hero: Hero, block: Block, door: Door });
});
```

`defineWorld` gives a `World`, and `useWorldLevel` plays one level of it. It is `usePlatformerLevel` for a world: `WorldActors` are the actors of its levels, with a `door`. It returns the same, with the name of the `level` and `restart`: `PlayedLevel` is their type. A `WorldDoor` has:

| Key | What it says |
|---|---|
| `from`, `at` | Its level, and its centre there |
| `to`, `place` | Where it leads. With no `place`: the start of the hero of that level |
| `w`, `h` | Its size. Default 40 by 60 |

One scene, `"Level"`, is for all the levels. `scene: "Play"` gives another name. `scenes: { cave: "Boss" }` gives a level its own scene: call `useWorldLevel` there too.

A wrong name is a type error, when TypeScript knows the names. It does not know them in a JSON file: take `start` from the file too, or TypeScript refuses the doors of the file. There, a wrong name is an error when the game starts, in dev: [`PLATFORMER:WORLD_INVALID`](../api/errors.md#platformer-world-invalid). Nor does it know them in a level written `const forest: WorldLevel`: write `platformerLevel({ … })`, as above.

A [setting of the movement](./move-a-hero.md#the-settings) at the root of `defineWorld` is for the heroes of all the levels: `defineWorld({ gravity: 1200, … })`. A setting is read from the kit, then the [game](./move-a-hero.md#the-settings), then the world, then the level, then its `hero`: the last one wins. A gravity is for the crates too: give [`gravity: useGravity`](./make-a-level.md#its-gravity) to `useWorldLevel`.

`self` is what GWEN gives to the factory of a scene: it says which level a door leads to. Do not forget it in `(self) => {`.

To change level, use a door. You can also write the move yourself, with `const scenes = useScenes()`, for a menu with a list of levels:

```ts
scenes.replace("Level", { level: "forest", place: "gate" });
```

With no `place`, the hero is at its start. With no `level`, the scene plays the `start` of the world, or its own level when it has one. A name that the world does not have is [refused](../api/errors.md#platformer-world-move): the level on the screen starts again, from where the hero came in. After a `scenes.push("Level", …)`, `scenes.back()` gives back the level that was there before.

## Animate the way

The way through a door is a transition of a GWEN scene. Write yours in the scene of the levels: GWEN waits for it before the level leaves, then once the next one is there.

```ts
import { useEngine } from "@gwenjs/core";
import { onTransitionEnter, onTransitionExit } from "@gwenjs/core/scene";
import { fadeIn, fadeOut } from "../fade";

// In the factory of the scene, beside `useWorldLevel`.
const { time } = useEngine();
onTransitionExit(() => fadeOut(300));
onTransitionEnter(async () => {
  const release = time.holdSimulation();
  try {
    await fadeIn(300);
  } finally {
    release();
  }
});
```

On the way out, GWEN holds the game: the hero does not move, and nothing hurts it. On the way in, the level already plays: `holdSimulation` makes it wait for the end of the animation. Without it, the hero can move during `fadeIn`. After 5 seconds, GWEN no longer waits for an animation, but your `holdSimulation` stays until `fadeIn` ends. So write both with the real time, a CSS transition for example: `useTimer` and `useTween` stop with the game, and the animation would never end.

## What stays

Through a door, the hero keeps its points: the score of the kit goes on. Call `useScore`, or give `score: ScoreText`, in each scene that plays a level: with neither, a coin gives no point, and it is taken. A coin that was taken stays taken when the hero comes back. The enemies always come back.

After a hurt, the hero goes back to its last [respawn point](./make-a-level.md#where-the-hero-comes-back), or to where it came in. The level goes on: nothing in it is made again. To start it again instead, from where the hero came in, call the `restart` that `useWorldLevel` returns: `useHook("platformer:respawn", restart)`.

A hero that falls out of its level goes back in the same way, once it is 200 units under it. `fall: 100` in `defineWorld` is another distance, and `fall: false` lets it fall. A level can have its own `fall`: it wins. The bottom of a level is the one of its blocks, its places, its doors and the rest of its data. The kit does not see a ground that your game adds itself, such as a tilemap: give a larger `fall`, or `false`. A hero that falls fast goes past a thin door between two steps: at the bottom of a pit, make it at least 60 high, and more when the pit is very deep or the gravity is strong.

With `keep: { coins: false }` in `defineWorld`, all the coins are there again each time a level starts, after a door or a `restart`. The points stay, so a coin taken twice counts twice: that is what this setting means.

For the rest, such as lives or keys, use a store of your own, made with `defineStore`: GWEN keeps it from one scene to the other.

`Progress` is the store of the kit: `points`, and `coins`, the coins taken in each level. `useScore` gives the same points. When you save a level in dev, it is again as the hero found it: no coin counts twice. With `keepAlive`, that is as it was the first time the hero came in. A new game clears `Progress`:

```ts
import { defineStore } from "@gwenjs/core/store";
import { Progress } from "@gwenjs/platformer-2d/world";

export const Run = defineStore("run", () => ({ lives: 3 }));

/** Call it in a scene, before you go to the first level. */
export function newGame(): void {
  Run.reset();
  Progress.reset();
}
```

To save the game, give both stores to `useSave`: `stores: [Run, Progress]`. Load it in a menu, before the first level. In a level, call `restart` after `load()`: the level is then made with the coins that are left.

A coin is known by its place in the level, `[x, y]`, and a level by its name. In an update of your game, you can add coins or put them in another order: the saved games stay right. A coin that you move is a new coin.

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
