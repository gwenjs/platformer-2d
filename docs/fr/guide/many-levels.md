# Plusieurs niveaux

`@gwenjs/platformer-2d/world` contient un monde : des niveaux, et les portes entre eux. Un jeu à un seul niveau ne l'importe pas, et n'en porte rien.

## Deux niveaux et une porte

Un `WorldLevel` est un [niveau](./make-a-level.md) avec des `places` : un nom, et l'endroit où arrive le centre du héros.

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

`defineWorld` donne un `World`, et `useWorldLevel` en joue un niveau. C'est `usePlatformerLevel` pour un monde : `WorldActors` sont les acteurs de ses niveaux, avec une `door`. Il renvoie la même chose, avec le nom du niveau dans `level`, et `restart` : `PlayedLevel` est leur type. Une `WorldDoor` a :

| Clé | Ce qu'elle dit |
|---|---|
| `from`, `at` | Son niveau, et son centre dans ce niveau |
| `to`, `place` | Où elle mène. Sans `place` : le départ du héros de ce niveau |
| `w`, `h` | Sa taille. Par défaut 40 sur 60 |

Une seule scène, `"Level"`, est pour tous les niveaux. `scene: "Play"` donne un autre nom. `scenes: { cave: "Boss" }` donne à un niveau sa propre scène : appelez-y aussi `useWorldLevel`.

Un nom faux est une erreur de type, quand TypeScript connaît les noms. Il ne les connaît pas dans un fichier JSON : prenez aussi `start` dans ce fichier, sinon TypeScript refuse les portes du fichier. Là, un nom faux est une erreur au démarrage du jeu, en dev : [`PLATFORMER:WORLD_INVALID`](../api/errors.md#platformer-world-invalid). Il ne les connaît pas non plus dans un niveau écrit `const forest: WorldLevel` : écrivez `platformerLevel({ … })`, comme plus haut.

Un [réglage du mouvement](./move-a-hero.md#les-reglages) à la racine de `defineWorld` est pour les héros de tous les niveaux : `defineWorld({ gravity: 1200, … })`. Un réglage est lu dans le kit, puis le [jeu](./move-a-hero.md#les-reglages), puis le monde, puis le niveau, puis son `hero` : le dernier l'emporte. Une gravité est aussi pour les caisses : donnez [`gravity: useGravity`](./make-a-level.md#sa-gravite) à `useWorldLevel`.

`self` est ce que GWEN donne à la fabrique d'une scène : il dit à quel niveau mène une porte. Ne l'oubliez pas dans `(self) => {`.

Pour changer de niveau, prenez une porte. Vous pouvez aussi écrire le déplacement vous-même, avec `const scenes = useScenes()`, pour un menu avec une liste de niveaux :

```ts
scenes.replace("Level", { level: "forest", place: "gate" });
```

Sans `place`, le héros est à son départ. Sans `level`, la scène joue le `start` du monde, ou son propre niveau quand elle en a un. Un nom que le monde n'a pas est [refusé](../api/errors.md#platformer-world-move) : le niveau à l'écran recommence, là où le héros est entré. Après un `scenes.push("Level", …)`, `scenes.back()` redonne le niveau qui était là avant.

## Animer le passage

Le passage par une porte est une transition d'une scène GWEN. Écrivez la vôtre dans la scène des niveaux : GWEN l'attend avant que le niveau parte, puis dès que le suivant est là.

```ts
import { useEngine } from "@gwenjs/core";
import { onTransitionEnter, onTransitionExit } from "@gwenjs/core/scene";
import { fadeIn, fadeOut } from "../fade";

// Dans la fabrique de la scène, à côté de `useWorldLevel`.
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

À la sortie, GWEN retient le jeu : le héros ne bouge pas, et rien ne le blesse. À l'entrée, le niveau joue déjà : `holdSimulation` le fait attendre la fin de l'animation. Sans lui, le héros peut bouger pendant `fadeIn`. Après 5 secondes, GWEN n'attend plus une animation, mais votre `holdSimulation` reste jusqu'à la fin de `fadeIn`. Écrivez donc les deux avec le temps réel, une transition CSS par exemple : `useTimer` et `useTween` s'arrêtent avec le jeu, et l'animation ne finirait jamais.

## Ce qui reste

À travers une porte, le héros garde ses points : le score du kit continue. Appelez `useScore`, ou donnez `score: ScoreText`, dans chaque scène qui joue un niveau : sans l'un des deux, une pièce ne donne aucun point, et elle est prise. Une pièce prise reste prise quand le héros revient. Les ennemis reviennent toujours.

Après une blessure, le héros revient à son dernier [point de retour](./make-a-level.md#ou-le-heros-revient), ou là où il est entré. Le niveau continue : rien n'y est recréé. Pour le recommencer plutôt, là où le héros est entré, appelez le `restart` que renvoie `useWorldLevel` : `useHook("platformer:respawn", restart)`.

Un héros qui tombe hors de son niveau revient de la même façon, dès qu'il est à 200 unités sous lui. `fall: 100` dans `defineWorld` est une autre distance, et `fall: false` le laisse tomber. Un niveau peut avoir son propre `fall` : il l'emporte. Le bas d'un niveau est celui de ses blocs, de ses places, de ses portes et du reste de ses données. Le kit ne voit pas un sol que votre jeu ajoute lui-même, comme une tilemap : donnez un `fall` plus grand, ou `false`. Un héros qui tombe vite dépasse une porte fine entre deux pas : au fond d'un puits, donnez-lui au moins 60 de haut, et plus quand le puits est très profond ou la gravité forte.

Avec `keep: { coins: false }` dans `defineWorld`, toutes les pièces sont là de nouveau à chaque début de niveau, après une porte ou un `restart`. Les points restent, donc une pièce prise deux fois compte deux fois : c'est ce que veut dire ce réglage.

Pour le reste, comme les vies ou les clés, prenez un store à vous, fait avec `defineStore` : GWEN le garde d'une scène à l'autre.

`Progress` est le store du kit : `points`, et `coins`, les pièces prises dans chaque niveau. `useScore` donne les mêmes points. Quand vous enregistrez un niveau en dev, il est de nouveau comme le héros l'a trouvé : aucune pièce ne compte deux fois. Avec `keepAlive`, c'est comme à la première entrée du héros. Une nouvelle partie vide `Progress` :

```ts
import { defineStore } from "@gwenjs/core/store";
import { Progress } from "@gwenjs/platformer-2d/world";

export const Run = defineStore("run", () => ({ lives: 3 }));

/** Appelez-la dans une scène, avant d'aller au premier niveau. */
export function newGame(): void {
  Run.reset();
  Progress.reset();
}
```

Pour sauver la partie, donnez les deux stores à `useSave` : `stores: [Run, Progress]`. Chargez-la dans un menu, avant le premier niveau. Dans un niveau, appelez `restart` après `load()` : le niveau est alors créé avec les pièces qui restent.

Une pièce est connue par sa place dans le niveau, `[x, y]`, et un niveau par son nom. Dans une mise à jour de votre jeu, vous pouvez ajouter des pièces ou changer leur ordre : les parties sauvées restent justes. Une pièce que vous déplacez est une nouvelle pièce.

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

`Door` est un [acteur prêt](./ready-actors.md), et `DoorProps` est ce qu'elle reçoit : `w` et `h`, et dans un monde `to` et `place`. Créez-la avant le niveau, comme ici : le héros est alors devant elle.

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
