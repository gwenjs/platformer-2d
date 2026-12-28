# Getting started

## Install

The kit is not published yet: this command works from the first release.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d
```

The kit is a library: it has no line of its own in `gwen.config.ts`. List the physics.

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

export default defineConfig({
  modules: [physics2d()],
});
```

## The parts

Take the parts you want. A part you do not import is not in your game.

| Import | What it holds | Needs |
|---|---|---|
| `@gwenjs/platformer-2d` | The rules: [groups](#groups) | `@gwenjs/physics2d` |

The rules draw nothing, read no key and play no sound: you choose the packages that do.

## Groups

`Groups` says what touches what. Give one of its groups to each collider.

| Group | For | Touches |
|---|---|---|
| `hero` | The hero | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | An enemy | `hero`, `ground`, `prop` |
| `ground` | The floor, a wall, a platform | `hero`, `enemy`, `prop` |
| `pickup` | A coin, a key | `hero` |
| `prop` | An ordinary object of your game | `hero`, `enemy`, `ground`, `prop` |

A crate rests on the floor, and the hero stands on it:

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

A world has one table of groups. With the kit, use `Groups` for every collider of the game, and not a table of your own beside it.
