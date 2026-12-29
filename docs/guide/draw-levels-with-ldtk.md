# Draw levels with LDtk

[LDtk](https://ldtk.io) is a free editor of 2D levels. `@gwenjs/platformer-2d/ldtk` reads its projects when the game is built: a level that you draw is the same data as one that you [write](./make-a-level.md). Nothing of the reader is in your game.

Save your project in `src/`, for example `src/levels/world.ldtk`. Then say what its things are, in `gwen.config.ts`:

```ts
import { defineConfig } from "@gwenjs/app";
import ldtk from "@gwenjs/platformer-2d/ldtk";
import platformer from "@gwenjs/platformer-2d/module";

const levels = ldtk({
  scale: 2, // World units for one pixel.
  solid: ["dirt", "stone"], // The values of an `IntGrid` layer that are blocks.
  entities: {
    Player: "hero",
    Coin: "coins",
    Door: "places", // Named by its field `name`, a `String`. With none: `Door`.
    Slime: { as: "enemies", path: "patrol", speed: 60 },
    Tree: false, // Left out.
  },
});
export default defineConfig({ modules: [platformer(), levels] });
```

**Draw each entity at the size of its actor.** The kit places things by their centre: a hero that is drawn smaller than its actor starts in the floor. The ready hero is 20 by 40 and the ready enemy 40 by 40, in world units. With `scale: 2`, draw them 10 by 20 and 20 by 20 pixels.

The game imports each level by its name in LDtk. Here is a [world](./many-levels.md) with all of them:

```ts
// src/world.ts
import { defineWorld } from "@gwenjs/platformer-2d/world";
import * as levels from "./levels/world.ldtk";

export const world = defineWorld({
  start: "Cave",
  levels,
  doors: [{ from: "Cave", at: levels.Cave.places.out, to: "Forest", place: "gate" }],
});
```

## Save and see

With the dev server, save in LDtk: the game plays the new level at once, and the hero stays where it is. A project that cannot be read says why on the page, and the game goes on with the level it has. The next good save plays.

TypeScript knows the names of your project: the levels and their places in the game, the entities, the values and the levels in `gwen.config.ts`. A wrong name is a type error. The dev server, a build and `gwen prepare` write them in `.gwen/types`: `LdtkNames` holds the ones of the config, and each level is an `LdtkLevel`.

## The options

`LdtkOptions` has:

| Option | What it says |
|---|---|
| `entities` | What each entity is: an `LdtkEntity`, one of the names below, or `false` to leave it out. An entity that is not said is an error |
| `solid` | The values of the `IntGrid` layers that are blocks, by name or by number. Their cells make few big blocks |
| `scale` | World units for one pixel. Default 1. Speeds and settings are in world units already |
| `levels` | The levels to read. Default: all of them |

| Name | What it makes | Its values |
|---|---|---|
| `"hero"` | The hero | The [settings of its movement](./move-a-hero.md) |
| `"blocks"` | A block of the size of the entity | `name`, for an actor of its own |
| `"platforms"`, `"enemies"` | A thing that comes and goes | `path` and `speed` |
| `"coins"` | A coin | None |
| `"places"` | Where a door is, or where it leads | `name`. Default: the one of the entity |

A value comes from the field of the entity that has its name. `path: "patrol"` names another field, and `speed: 60` gives one number to all. A `name` is a `String`, a `path` is a `Point` or an `Array<Point>`, and the others are an `Int` or a `Float`.

Draw the points of a path in the row or in the column of the entity. It goes to its first point first: a speed has no sign here. A level with no hero starts at its first place, in the order of their names.

## What is read

The formats 1.0 to 1.5 of LDtk, with one file or one for each level. A project has one world, and two projects of a game have two names. Its tiles are not drawn yet: [gwen#2072](https://github.com/gwenjs/gwen/issues/2072).

A mistake gives its level, its entity and its field: [`PLATFORMER:LDTK_INVALID`](../api/errors.md#platformer-ldtk-invalid).
