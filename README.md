# @gwenjs/platformer-2d

2D platformer kit for GWEN: the rules of the genre, on `@gwenjs/physics2d`. Not published yet.

The main entry holds rules only: no renderer, no input and no sound.

## Groups

`Groups` says what touches what. Give a collider one of its groups: `hero`, `enemy`, `ground`, `pickup` or `prop`. Use `prop` for the ordinary objects of your game, such as a crate.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

| Group | Touches |
|---|---|
| `hero` | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | `hero`, `ground`, `prop` |
| `ground` | `hero`, `enemy`, `prop` |
| `pickup` | `hero` |
| `prop` | `hero`, `enemy`, `ground`, `prop` |
