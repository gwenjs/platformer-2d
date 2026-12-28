# Dessiner des niveaux avec LDtk

[LDtk](https://ldtk.io) est un éditeur gratuit de niveaux 2D. `@gwenjs/platformer-2d/ldtk` lit ses projets quand le jeu est construit : un niveau dessiné donne les mêmes données qu'un niveau que vous [écrivez](./make-a-level.md). Rien du lecteur n'est dans votre jeu.

Enregistrez votre projet dans `src/`, par exemple `src/levels/world.ldtk`. Puis dites ce que sont ses choses, dans `gwen.config.ts` :

```ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";
import ldtk from "@gwenjs/platformer-2d/ldtk";

const levels = ldtk({
  scale: 2, // Unités du monde pour un pixel.
  solid: ["dirt", "stone"], // Les valeurs d'un calque `IntGrid` qui sont des blocs.
  entities: {
    Player: "hero",
    Coin: "coins",
    Door: "places", // Nommée par son champ `name`, un `String`. Sans lui : `Door`.
    Slime: { as: "enemies", path: "patrol", speed: 60 },
    Tree: false, // Laissé de côté.
  },
});
export default defineConfig({ modules: [physics2d(), levels] });
```

**Dessinez chaque entité à la taille de son acteur.** Le kit place les choses par leur centre : un héros dessiné plus petit que son acteur part dans le sol. Le héros prêt à l'emploi fait 20 sur 40 et l'ennemi 40 sur 40, en unités du monde. Avec `scale: 2`, dessinez-les en 10 sur 20 et 20 sur 20 pixels.

Le jeu importe chaque niveau par son nom dans LDtk. Voici un [monde](./many-levels.md) avec tous les niveaux :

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

`LdtkOptions` sont les options de `ldtk`, et une `LdtkEntity` est ce qu'une entité peut être. Une valeur est un nombre pour toutes, ou le nom d'un champ : ici `patrol`, de type `Array<Point>`. Sans héros, un niveau commence à sa première place, dans l'ordre de leurs noms.

TypeScript connaît chaque niveau, un `LdtkLevel`, et ses places : un nom faux est une erreur de type. Une faute dans le projet donne son niveau, son entité et son champ : [`PLATFORMER:LDTK_INVALID`](../api/errors.md#platformer-ldtk-invalid).
