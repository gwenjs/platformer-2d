# Faire un niveau

Un niveau, ce sont de simples données : un héros, des blocs, des plateformes, des ennemis et des pièces. Il ne contient ni fonction ni acteur : un fichier JSON est donc aussi un niveau. Écrivez-le dans `platformerLevel({ … })`, comme ci-dessous : la fonction rend les mêmes données. TypeScript vous arrête sur une clé fausse, et le build sur une [valeur fausse](#quand-un-niveau-est-faux). Dans un fichier JSON, seul le contrôle en dev voit une clé inconnue ou une taille de 0. `PlatformerLevel` est le type d'un niveau.

```ts
import { platformerLevel } from "@gwenjs/platformer-2d";

export const cave = platformerLevel({
  hero: { at: [0, 280], jump: 700, gravity: 1200 },
  blocks: [
    { at: [0, 320], w: 1000, h: 40 },
    { at: [300, 250], w: 40, h: 40, name: "ice" },
  ],
  platforms: [{ at: [700, 300], w: 120, h: 20, from: 600, to: 900, speed: 80 }],
  enemies: [{ at: [200, 280], from: 100, to: 260, speed: 60 }],
  coins: [
    [100, 250],
    [150, 250],
  ],
});
```

Les places et les tailles sont en unités du monde, et +y va vers le bas. `at` est le centre d'une chose.

| Champ | Ce qu'il contient |
|---|---|
| `hero` | `at`, et n'importe quel [réglage du mouvement](./move-a-hero.md#les-reglages) |
| `blocks` | Ce qui ne bouge pas : `at`, `w`, `h`, et un `name` si vous en voulez un |
| `platforms` | Ce qui bouge et porte le héros : `at`, `w`, `h` et un trajet |
| `enemies` | `at` et un trajet |
| `coins` | La place de chaque pièce |
| `respawns` | Où le héros [revient](#ou-le-heros-revient) : `at`, et `w`, `h` si 40 sur 60 ne va pas |
| `run`, `jump`, `gravity`… | Un [réglage du mouvement](./move-a-hero.md#les-reglages) pour ce niveau. Celui de `hero` l'emporte. `gravity` est aussi pour les [caisses](#sa-gravite) |

Un trajet, c'est `from`, `to` et `speed` : la chose va et vient entre deux x, ou entre deux y avec `vertical: true`. Ce sont des places de son centre, et `from` est plus petit que `to`. Si `at` est en dehors, elle y entre d'abord. Entre les deux, elle part vers la droite, ou vers le bas ; avec un `speed` sous 0, vers la gauche, ou vers le haut.

## Le mettre dans une scène

Appelez `usePlatformerLevel` dans votre propre scène, à côté du reste de votre code. Donnez-lui le niveau et les acteurs qui le jouent.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Hero } from "../actors/Hero";
import { Lift } from "../actors/Lift";
import { Slime } from "../actors/Slime";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Lift, enemy: Slime, coin: Coin });
});
```

`PlatformerActors` est le type du second argument. `hero` et `block` sont toujours là. Les autres sont nécessaires quand le niveau a leur liste : avec `enemies` et sans `enemy`, TypeScript dit que `enemy` manque. `gravity` est nécessaire quand le niveau [en règle une](#sa-gravite). Pour un niveau typé `const cave: PlatformerLevel`, il les faut tous : ce type ne dit pas quelles listes sont là, `platformerLevel` le dit. Un acteur que vous ne donnez pas n'est pas dans votre jeu. `score` est créé une fois avec le niveau : le [score à l'écran](./enemies-and-coins.md#a-l-ecran), par exemple.

Le niveau est créé quand la scène commence, et il part avec elle. Un `onEnter` écrit après l'appel le trouve prêt. Dans une scène avec `keepAlive`, le niveau dort et se réveille tel qu'il était, et votre `onEnter` s'exécute de nouveau.

## Où le héros revient

Le [`Hero` prêt](./ready-actors.md) qui est blessé revient au dernier point de retour qu'il a touché. Avant le premier, il revient au départ du niveau. Rien d'autre n'est refait : une pièce prise reste prise.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, RespawnPoint } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

const cave = {
  hero: { at: [0, 280] },
  blocks: [{ at: [0, 320], w: 2000, h: 40 }],
  respawns: [{ at: [400, 280] }],
};

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, respawn: RespawnPoint });
});
```

- Votre propre héros fait de même avec `onHurt: movement.respawn` : voir les [ennemis](./enemies-and-coins.md#ennemis). `movement.respawn()` marche de partout, d'un bouton de votre menu par exemple.
- Votre propre point est un acteur qui appelle `useRespawnPoint`, avec `{ w: 40, h: 60 }` par exemple. Il crée la zone : n'ajoutez pas de collider. Il marche aussi sans niveau : le départ est alors la première place du héros.
- Le centre du héros va au centre du point. Laissez-lui de la place au-dessus du sol.

Un héros qui tombe hors de son niveau tombe sans fin. Avec `useFallLimit`, il revient aussi, dès qu'il est à 200 unités sous les `bounds` du niveau. Le kit ne voit pas un sol que votre jeu ajoute lui-même, comme une tilemap : s'il y en a un sous le niveau, donnez une distance plus grande. C'est le second argument :

```ts
import { useFallLimit } from "@gwenjs/platformer-2d";

useFallLimit(usePlatformerLevel(cave, { hero: Hero, block: Block, respawn: RespawnPoint }), 400);
```

Chaque retour envoie `platformer:respawn`, après `platformer:hurt` ou `platformer:fall`. Pour enlever une vie, écoutez-le :

```ts
import { useHook } from "@gwenjs/core";
import { defineStore, useStore } from "@gwenjs/core/store";
import { defineSystem } from "@gwenjs/core/system";

export const Run = defineStore("run", () => ({ lives: 3 }));

export const Lives = defineSystem("lives", () => {
  const run = useStore(Run);
  useHook("platformer:respawn", () => {
    run.lives -= 1;
  });
});
```

## Suivre le héros avec une caméra

L'appel renvoie un `PlacedLevel` : le `hero` et les `cameraBounds` du niveau. C'est ce qu'il faut à une caméra, celle de `@gwenjs/camera2d` par exemple :

```ts
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";
import { hills } from "../levels/hills";

export const Hills = defineScene("Hills", () => {
  const { hero, cameraBounds } = usePlatformerLevel(hills, { hero: Hero, block: Block });
  const camera = use2DCamera({ bounds: cameraBounds });
  onEnter(() => camera.follow(hero.entityId));
});
```

Lisez `hero.entityId` dans un `onEnter` écrit après l'appel : le héros est créé quand la scène commence. Avant, la lecture lance [`PLATFORMER:HERO_NOT_READY`](../api/errors.md#platformer-hero-not-ready). `coins` contient l'identifiant de chaque pièce, dans l'ordre du niveau : il est vide avant le début de la scène. Dans un [monde](./many-levels.md#ce-qui-reste), les pièces prises avant n'y sont pas, sauf si `keep.coins` vaut `false`.

`bounds` est `{ x, y, width, height }`, et `x`, `y` est son coin en haut à gauche. Il contient le départ du héros, les blocs, les pièces, et les plateformes et les ennemis avec leurs trajets. Un niveau ne connaît pas la taille d'un héros, d'une pièce ou d'un ennemi : `bounds` lit leur centre.

`cameraBounds` est la même boîte, sans haut. Donnez-la à la caméra telle quelle, quelle que soit la taille de l'écran : la vue s'arrête aux deux côtés et au bas du niveau, et monte aussi haut que le héros saute. Un niveau plus étroit que l'écran est au milieu, et un niveau moins haut repose sur le bas de l'écran.

Pour un plafond, dans un niveau plus haut que l'écran, écrivez `use2DCamera({ bounds })` : la vue s'arrête aussi au sommet de la chose la plus haute, et un héros qui saute au-dessus sort de l'écran.

## Les réglages d'un niveau

Un réglage est lu dans le kit, puis le [jeu](./move-a-hero.md#les-reglages), puis le niveau, puis `hero` : le dernier l'emporte. Ainsi, `gravity: 400` à la racine d'un niveau fait sauter son héros plus haut là, et pas dans les autres. Un réglage que personne n'écrit garde la [valeur du kit](./move-a-hero.md#les-reglages).

### Sa gravité

`gravity` à la racine d'un niveau tire son héros, et aussi les caisses et les autres corps dynamiques. Donnez `useGravity`, de `@gwenjs/physics2d`, avec les acteurs : sans `gravity` à cet endroit, TypeScript dit qu'il manque.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { useGravity } from "@gwenjs/physics2d";
import { platformerLevel, usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

const moon = platformerLevel({
  gravity: 400,
  hero: { at: [0, 280] },
  blocks: [{ at: [0, 320], w: 1000, h: 40 }],
});

export const Moon = defineScene("Moon", () => {
  usePlatformerLevel(moon, { hero: Hero, block: Block, gravity: useGravity });
});
```

- Le niveau suivant a sa propre gravité. Dans un niveau qui n'en règle pas, les caisses et le héros ont celle de [`platformer()`](./getting-started.md#en-une-ligne). Dans un jeu sans cette ligne, les caisses ont celle de `physics2d()`, et le héros celle du kit.
- Pour le héros seulement, écrivez-la dans `hero` : `hero: { at: [0, 280], gravity: 400 }`. Il ne faut alors pas de `useGravity`.
- Écrivez `platformerLevel({ … })`, comme ci-dessus : un niveau sans gravité ne demande alors rien. Un niveau typé `const moon: PlatformerLevel` demande `gravity`, même s'il n'en règle pas.
- Avec deux niveaux dans une scène, les caisses ont la gravité du dernier qui en règle une.
- Le `gravityScale` d'une caisse la multiplie toujours.

## Quand un niveau est faux

Une faute dans le niveau arrête le build, et la scène en dev. L'erreur donne le chemin de chaque faute et sa correction : `level.blocks.2.h is 0. Give a finite number above 0.` Elle trouve une taille de 0, un nombre qui n'est pas fini, un `from` qui n'est pas plus petit que son `to`, un héros ou un point de retour dans un bloc, une clé inconnue, une liste sans acteur et une gravité sans `useGravity`. Les [erreurs](../api/errors.md#platformer-level-invalid) en disent plus. Un jeu livré ne contient pas ces contrôles.

Avec [`platformer()`](./getting-started.md#en-une-ligne) dans `gwen.config.ts`, le build lit le niveau dans votre code, sans lancer le jeu. La forme du niveau décide donc de qui le contrôle :

| Le niveau | Au build | En dev |
|---|---|---|
| Écrit dans `platformerLevel({ … })`, ou dans l'appel `usePlatformerLevel({ … }, …)` | oui, avec le fichier et la ligne | oui |
| Le même, avec une `const` du même fichier pour un nombre, un texte ou un booléen : `h: HIGH` | oui | oui |
| Avec une `const` qui contient un objet ou une liste, une valeur importée ou un appel | non | oui |
| Un fichier JSON | non | oui |

Sans la ligne `platformer()`, seul dev contrôle les niveaux. Le build ne connaît pas vos acteurs : une liste sans acteur et une gravité sans `useGravity` sont lues en dev seulement. Avec `debug: true` dans `engine`, dans `gwen.config.ts`, le build dit chaque appel de ces deux fonctions dont il n'a pas lu le niveau. Un niveau importé dans l'appel de `usePlatformerLevel` en est un, même quand son fichier est lu.

## Enregistrer pendant que le jeu tourne

En dev, enregistrez un niveau, en TypeScript ou en JSON, et voyez-le aussitôt : le héros garde sa place, et sa vitesse avec `usePlatformerMovement`. Le score du kit revient à 0 avec toutes les pièces, ou dans un [monde](./many-levels.md#ce-qui-reste) au score et aux pièces de l'entrée du héros, donc rien n'est compté deux fois : remettez en place ce que compte votre jeu dans `useHook("platformer:reload", …)`. Un héros qui est maintenant dans un bloc va à la place libre la plus proche, ou à son départ. Un héros tombé sous le niveau revient à son départ. La console le dit. Le héros oublie le point de retour qu'il a touché : blessé, il revient au départ du niveau.

Un fichier avec une faute attend votre prochain enregistrement correct, et GWEN montre la faute sur la page jusque-là, ou jusqu'à ce que vous la fermiez. Quand le premier enregistrement d'une page a une erreur de syntaxe, ou quand le jeu est cassé à l'ouverture de la page, le prochain enregistrement correct recharge la page.

## Ce que reçoivent vos acteurs

Un acteur d'un niveau reçoit des props. Écrivez leur type, et votre acteur va dans le niveau.

| Acteur | Type de ses props | Ce qu'elles contiennent |
|---|---|---|
| Héros | `HeroProps` | `at`, l'endroit où il commence, et les réglages du niveau, puis ceux de `hero` |
| Blocs | `BlockProps` | `boxes` : chacune a `w`, `h`, `offsetX` et `offsetY`. Et `name` |
| Plateforme | `PlatformProps` | `w`, `h`, `from`, `to`, `speed`, `vertical` |
| Ennemi | `EnemyProps` | `from`, `to`, `speed`, `vertical` |
| Point de retour | `RespawnPointProps` | `w`, `h` |
| Pièce, score | aucune | La place d'une pièce est celle de son acteur |

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import type { BlockProps, HeroProps } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", (props: HeroProps) => {
  usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});

export const Block = defineActor("block", ({ boxes }: BlockProps) => {
  for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
});
```

Un seul acteur tient tous les blocs sans nom : 1 000 blocs se font bien plus vite que 1 000 acteurs. Un bloc avec un `name` est un acteur à lui seul, avec une seule boîte : il peut avoir son propre aspect, ou se casser, sans les autres. Ne nommez que les blocs qui en ont besoin : chaque nom coûte un acteur.

Le [`Block` prêt](./ready-actors.md) crée aussi un petit acteur pour dessiner chaque boîte. Chaque bloc prend donc une des 10 000 entités qu'un jeu a par défaut : au-delà, le niveau s'arrête avec `CORE:ENTITY_LIMIT_REACHED`. Écrivez `engine: { maxEntities: 20_000 }` dans `gwen.config.ts`, ou réunissez les blocs qui se touchent.
