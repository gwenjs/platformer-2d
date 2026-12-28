# Acteurs prêts

Quatre acteurs qui jouent un [niveau](./make-a-level.md). Chacun réunit les comportements des [ennemis et pièces](./enemies-and-coins.md) et un collider, en moins de 15 lignes. Vous écrivez le héros.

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

| Acteur | Ce que c'est | Props |
|---|---|---|
| `Block` | Un sol ou un mur. Un acteur tient plusieurs boîtes | `BlockProps` |
| `Platform` | Va et vient, et porte le héros, qui la traverse en sautant par-dessous | `PlatformProps` |
| `Enemy` | 40 unités sur 40. Va et vient, blesse le héros, et meurt quand le héros atterrit dessus | `EnemyProps` |
| `Coin` | 30 unités sur 30. Un héros la prend une fois | aucune |

- `useActor(Coin).spawn({ at: [500, 160] })` en crée une sans niveau. Les [props](./make-a-level.md#ce-que-recoivent-vos-acteurs) sont celles d'un niveau.
- Ils marchent avec tout héros qui a un collider dans `Groups.hero`. Pour tuer un ennemi ou être blessé par lui, le héros a besoin de `useStomper`.
- Ils n'ont pas d'image : le kit ne dessine pas.

## En changer un

Un acteur n'a pas d'option pour sa taille ni pour son image. Écrivez plutôt le vôtre : c'est aussi court. Un ennemi deux fois plus large :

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
