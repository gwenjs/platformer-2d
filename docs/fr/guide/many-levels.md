# Plusieurs niveaux

`@gwenjs/platformer-2d/world` contient un monde : des niveaux, et les portes entre eux. Un jeu à un seul niveau ne l'importe pas, et n'en porte rien.

## Deux niveaux et une porte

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

`defineWorld` donne un `World`. Un `WorldLevel` est un [niveau](./make-a-level.md) avec des `places` : `places: { gate: [300, 480] }` est l'endroit où arrive le centre du héros. Une `WorldDoor` a :

| Clé | Ce qu'elle dit |
|---|---|
| `from`, `at` | Son niveau, et son centre dans ce niveau |
| `to`, `place` | Où elle mène. Sans `place` : le départ du héros de ce niveau |
| `w`, `h` | Sa taille. Par défaut 40 sur 60 |

Un nom qui n'existe pas est une erreur de type. Dans un fichier JSON, TypeScript ne connaît pas les noms : il accepte tout texte.

La scène qui joue un monde n'est pas encore dans le kit.

## Une porte sans monde

`useDoor` fait d'un acteur une porte. Quand un héros la touche, elle émet `platformer:door` : votre scène va alors où vous voulez, avec le navigateur de GWEN.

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

`Door` est un [acteur prêt](./ready-actors.md), et `DoorProps` est ce qu'elle reçoit : `w` et `h`. Créez-la avant le niveau, comme ici : le héros est alors devant elle.

| Événement | Arguments | Quand |
|---|---|---|
| `platformer:door` | `door`, `hero` | Une porte s'ouvre à un héros : il entre, ou `when` passe à vrai |

`WorldHooks` déclare cet événement. TypeScript le connaît dès qu'un fichier du jeu importe `@gwenjs/platformer-2d/world`, ou les acteurs prêts.

Un héros qui arrive dans une porte ouverte n'est pas renvoyé : il doit d'abord la quitter. Deux portes peuvent donc mener l'une à l'autre.

## Une porte à clé

Écrivez votre propre acteur. `DoorOptions` sont les options de `useDoor` : `w` et `h` sont la taille de la zone, et `when` dit si la porte est ouverte. Elle est demandée à chaque pas, pour chaque héros dans la zone : la porte peut donc s'ouvrir plus tard, quand le joueur appuie sur un bouton par exemple.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useDoor } from "@gwenjs/platformer-2d/world";
import { bag } from "../bag";

export const Gate = defineActor("gate", () => {
  useDoor({ w: 40, h: 60, when: () => bag.keys > 0 });
});
```
