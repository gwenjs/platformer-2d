# Dessiner des niveaux avec LDtk

[LDtk](https://ldtk.io) est un éditeur gratuit de niveaux 2D. `@gwenjs/platformer-2d/ldtk` lit ses projets quand le jeu est construit : un niveau dessiné donne les mêmes données qu'un niveau que vous [écrivez](./make-a-level.md). Rien du lecteur n'est dans votre jeu.

Enregistrez votre projet dans `src/`, par exemple `src/levels/world.ldtk`. Puis dites ce que sont ses choses, dans `gwen.config.ts` :

```ts
import { defineConfig } from "@gwenjs/app";
import ldtk from "@gwenjs/platformer-2d/ldtk";
import platformer from "@gwenjs/platformer-2d/module";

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
export default defineConfig({ modules: [platformer(), levels] });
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

## Enregistrer et voir

Avec le serveur de dev, enregistrez dans LDtk : le jeu joue aussitôt le nouveau niveau, et le héros reste où il est. Un projet illisible dit pourquoi sur la page, et le jeu continue avec le niveau qu'il a. Le prochain bon enregistrement est joué.

TypeScript connaît les noms de votre projet : les niveaux et leurs places dans le jeu, les entités, les valeurs et les niveaux dans `gwen.config.ts`. Un nom faux est une erreur de type. Le serveur de dev, un build et `gwen prepare` les écrivent dans `.gwen/types` : `LdtkNames` contient ceux de la configuration, et chaque niveau est un `LdtkLevel`.

## Les options

`LdtkOptions` contient :

| Option | Ce qu'elle dit |
|---|---|
| `entities` | Ce qu'est chaque entité : une `LdtkEntity`, un des noms ci-dessous, ou `false` pour la laisser de côté. Une entité dont on ne dit rien est une erreur |
| `solid` | Les valeurs des calques `IntGrid` qui sont des blocs, par nom ou par numéro. Leurs cases font peu de grands blocs |
| `scale` | Unités du monde pour un pixel. Par défaut 1. Les vitesses et les réglages sont déjà en unités du monde |
| `levels` | Les niveaux à lire. Par défaut : tous |

| Nom | Ce qu'il crée | Ses valeurs |
|---|---|---|
| `"hero"` | Le héros | Les [réglages de son mouvement](./move-a-hero.md) |
| `"blocks"` | Un bloc de la taille de l'entité | `name`, pour un acteur à lui |
| `"platforms"`, `"enemies"` | Une chose qui va et vient | `path` et `speed` |
| `"coins"` | Une pièce | Aucune |
| `"places"` | Où est une porte, ou bien où elle mène | `name`. Par défaut : celui de l'entité |

Une valeur vient du champ de l'entité qui a son nom. `path: "patrol"` nomme un autre champ, et `speed: 60` donne un même nombre à toutes. Un `name` est un `String`, un `path` est un `Point` ou un `Array<Point>`, et les autres sont un `Int` ou un `Float`.

Dessinez les points d'un chemin sur la ligne ou sur la colonne de l'entité. Elle va d'abord vers son premier point : une vitesse n'a pas de signe ici. Un niveau sans héros commence à sa première place, dans l'ordre de leurs noms.

## Ce qui est lu

Les formats 1.0 à 1.5 de LDtk, avec un seul fichier ou un par niveau. Un projet a un seul monde, et deux projets d'un jeu ont deux noms. Ses tuiles ne sont pas encore dessinées : [gwen#2072](https://github.com/gwenjs/gwen/issues/2072).

Une faute donne son niveau, son entité et son champ : [`PLATFORMER:LDTK_INVALID`](../api/errors.md#platformer-ldtk-invalid).
