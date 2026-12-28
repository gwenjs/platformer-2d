# Draw levels with LDtk

[LDtk](https://ldtk.io) is a free editor of 2D levels. `@gwenjs/platformer-2d/ldtk` reads its projects when the game is built: a level that you draw is the same data as one that you [write](./make-a-level.md). Nothing of the reader is in your game.

Save your project in `src/`, for example `src/levels/world.ldtk`. Then say what its things are, in `gwen.config.ts`:

```ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";
import ldtk from "@gwenjs/platformer-2d/ldtk";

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
export default defineConfig({ modules: [physics2d(), levels] });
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

`LdtkOptions` are the options of `ldtk`, and an `LdtkEntity` is what an entity can be. A value is a number for all of them, or the name of a field: here `patrol`, of type `Array<Point>`. With no hero, a level starts at its first place, in the order of their names.

TypeScript knows each level, an `LdtkLevel`, and its places: a wrong name is a type error. A mistake in the project gives its level, its entity and its field: [`PLATFORMER:LDTK_INVALID`](../api/errors.md#platformer-ldtk-invalid).
