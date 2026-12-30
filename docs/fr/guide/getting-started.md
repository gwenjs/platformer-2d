# Démarrage

## En une ligne

`@gwenjs/platformer-2d/module` liste pour vous les modules d'un jeu de plateforme.

Le kit n'est pas encore publié : cette commande marche à partir de la première version.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d @gwenjs/camera2d @gwenjs/input @gwenjs/renderer-html
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
```

`PlatformerOptions` est le type de ses options. Ce sont les [réglages](./move-a-hero.md#les-reglages) de tous les héros, et `controls`, les [touches](#commandes) :

```ts
platformer({ gravity: 900, run: 300, controls: { jump: ["KeyW"] } });
```

`gravity` tire le héros, et aussi les caisses et les autres corps dynamiques : 1500 si vous ne l'écrivez pas. Un jeu qui liste `physics2d()` lui-même, sans `platformer()`, garde celle de `physics2d()` pour ses caisses, environ 490.

Changez ce que la ligne apporte avec `modules`. Chaque nom prend les options de son module.

| Nom | Paquet | Vous pouvez aussi écrire |
|---|---|---|
| `physics2d` | `@gwenjs/physics2d` | |
| `camera` | `@gwenjs/camera2d` | `false`, ou un autre module |
| `input` | `@gwenjs/input` | `false`, quand votre jeu a ses [propres touches](./use-your-own.md) : rien ne lit alors `controls` |
| `renderer` | `@gwenjs/renderer-html` | `false`, ou un autre renderer |

Avec `false` ou un autre module, vous n'installez pas le paquet. TypeScript demande alors `skipLibCheck: true`, comme dans les jeux que fait `gwen init`.

`modules: { physics2d: { gravity: { y: 490 } } }` ne change que les caisses.

Le jeu tourne aussi sur `@gwenjs/renderer-canvas`, qui le dessine sur un seul canvas et affiche son [score](./enemies-and-coins.md#a-l-ecran) :

```sh
pnpm add @gwenjs/renderer-canvas
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererCanvas from "@gwenjs/renderer-canvas/module";

export default defineConfig({
  modules: [platformer({ modules: { renderer: rendererCanvas() } })],
});
```

`@gwenjs/renderer-three` n'affiche aucun texte. Pour un score, listez aussi `@gwenjs/renderer-html`, et dites lequel dessine :

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import three from "@gwenjs/renderer-three/module";

export default defineConfig({
  modules: [platformer({ modules: { renderer: three() } }), rendererHtml()],
  contracts: { visual: "@gwenjs/renderer-three" },
});
```

## Sans la ligne

Le kit est aussi une bibliothèque : un jeu peut prendre ses parties, et lister ses modules lui-même. La physique est le module dont le kit a besoin.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

export default defineConfig({
  modules: [physics2d()],
});
```

## Les parties

Prenez les parties que vous voulez. Une partie que vous n'importez pas n'est pas dans votre jeu.

| Import | Ce qu'il contient | Demande |
|---|---|---|
| `@gwenjs/platformer-2d` | Les règles : [groupes](#groupes), [événements](#evenements), le [mouvement d'un héros](./move-a-hero.md) et un [niveau](./make-a-level.md) fait de données | `@gwenjs/physics2d` |
| `@gwenjs/platformer-2d/controls` | Les [commandes](#commandes) du héros, et `usePlayerIntent` pour [le déplacer](./move-a-hero.md) avec elles | `@gwenjs/input` |
| `@gwenjs/platformer-2d/actors` | Cinq [acteurs prêts](./ready-actors.md) : un bloc, une plateforme, un ennemi, une pièce et une porte | `@gwenjs/physics2d` et un renderer |
| `@gwenjs/platformer-2d/hud` | Le [score à l'écran](./enemies-and-coins.md#a-l-ecran) | Un renderer qui affiche des textes |
| `@gwenjs/platformer-2d/ldtk` | Les niveaux [dessinés dans LDtk](./draw-levels-with-ldtk.md), pour `gwen.config.ts` | Rien |
| `@gwenjs/platformer-2d/looks` | Les [images](./give-it-your-art.md) des acteurs prêts, et des vôtres | Un renderer qui dessine des images |
| `@gwenjs/platformer-2d/module` | Le kit [en une ligne](#en-une-ligne) de `gwen.config.ts` | `@gwenjs/physics2d`, et les paquets de la ligne que vous gardez |
| `@gwenjs/platformer-2d/player` | Le [héros prêt](./ready-actors.md) | `@gwenjs/physics2d`, `@gwenjs/input` et un renderer |
| `@gwenjs/platformer-2d/world` | Les portes d'un jeu à [plusieurs niveaux](./many-levels.md) | `@gwenjs/physics2d` |

Les règles ne dessinent rien, ne lisent aucune touche et ne jouent aucun son : vous choisissez les paquets qui le font. Pour voir un niveau tout de suite, commencez par les [acteurs prêts](./ready-actors.md) : ils sont dessinés comme des boîtes.

## Groupes

`Groups` dit ce qui touche quoi. Donnez un de ses groupes à chaque collider.

| Groupe | Pour | Touche |
|---|---|---|
| `hero` | Le héros | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | Un ennemi | `hero`, `ground`, `prop` |
| `ground` | Le sol, un mur, une plateforme | `hero`, `enemy`, `prop` |
| `pickup` | Une pièce, une clé | `hero` |
| `prop` | Un objet ordinaire de votre jeu | `hero`, `enemy`, `ground`, `prop` |
| `ladder` | Une échelle : un endroit, pas un obstacle | Rien |

Une caisse repose sur le sol, et le héros tient debout dessus :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

Un monde a une seule table de groupes. Avec le kit, prenez `Groups` pour chaque collider du jeu, et pas une table à vous à côté.

## Événements

Les parties du kit se parlent par des événements. `PlatformerHooks` les déclare, et votre jeu les écoute avec `useHook`, pour un son, un score ou un effet. Chaque argument a son type, sans cast : `hero`, `enemy`, `coin` et `point` sont des identifiants d'entités. TypeScript connaît ces événements dès qu'un fichier du jeu importe `@gwenjs/platformer-2d`, pour `Groups` ou pour autre chose. L'événement d'une porte est dans `WorldHooks` : voir [Plusieurs niveaux](./many-levels.md).

| Événement | Arguments | Quand |
|---|---|---|
| `platformer:jump` | `hero`, `"ground"` ou `"air"` | Le héros saute |
| `platformer:land` | `hero` | Le héros touche de nouveau le sol |
| `platformer:stomp` | `enemy`, `hero` | Le héros retombe sur un ennemi |
| `platformer:hurt` | `hero`, `enemy` | Un ennemi blesse le héros |
| `platformer:coin` | `coin`, `hero` | Le héros prend une pièce |
| `platformer:respawn-point` | `point`, `hero` | Le héros touche un [point de retour](./make-a-level.md#ou-le-heros-revient) |
| `platformer:fall` | `hero` | Le héros est tombé hors de son niveau |
| `platformer:respawn` | `hero` | Le héros y est revenu, ou à son départ |
| `platformer:reload` | `hero` | En dev seulement : vous avez [enregistré le niveau](./make-a-level.md#enregistrer-pendant-que-le-jeu-tourne), et il est refait |

```ts
import { useHook } from "@gwenjs/core";
import { defineSystem } from "@gwenjs/core/system";

export const CoinCounter = defineSystem("coin-counter", () => {
  let coins = 0;
  useHook("platformer:coin", (_coin, hero) => {
    coins += 1;
    console.log(`${hero} has ${coins} coins`);
  });
});
```

Un objet de votre jeu envoie les mêmes événements avec `emit` : une pièce écrite par vous appelle `emit("platformer:coin", coin, hero)`, et le compteur ci-dessus la compte.

## Commandes

L'entrée `@gwenjs/platformer-2d/controls` contient les touches du héros. Seuls cette entrée, le héros prêt et `input` de [la ligne](#en-une-ligne) demandent `@gwenjs/input` : un jeu qui lit ses propres touches écrit `modules: { input: false }` dans la ligne, et ne l'installe pas.

```sh
pnpm add @gwenjs/input
```

Avec [la ligne](#en-une-ligne), écrivez les touches dans `controls` : `platformer({ controls: { left: "KeyA" } })`. Sans elle, `createPlatformerContext` crée le contexte d'entrée `platformer:controls`. `PlatformerControls` est son option : les touches `left`, `right`, `up`, `down` et `jump`. Sans option, les flèches font courir et grimper, et la barre d'espace ou la flèche du haut fait sauter.

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import { Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";

export default defineConfig({
  modules: [
    physics2d(),
    input({
      contexts: {
        "platformer:controls": createPlatformerContext({
          left: Keys.A,
          right: Keys.D,
          up: Keys.W,
          down: Keys.S,
          jump: [Keys.Space, Keys.W],
        }),
      },
    }),
  ],
});
```

Trois actions en sortent : `Move`, de -1 (gauche) à 1 (droite), `Climb`, de -1 (haut) à 1 (bas), et `Jump`. `Climb` est pour une [échelle](./more-moves.md#echelle).

```ts
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { useAction } from "@gwenjs/input";
import { Jump, Move } from "@gwenjs/platformer-2d/controls";

export const ShowKeys = defineSystem("show-keys", () => {
  onUpdate(() => {
    const move = useAction(Move);
    const jump = useAction(Jump);
    console.log(move.value, jump.isPressed);
  });
});
```

Appelez `useAction` dans `onUpdate` : elle lit l'image en cours, et ce que vous gardez ne change jamais.

Une action est connue par son nom : `defineAction("platformer:move", { type: "axis1d" })` dans votre jeu est la même action que `Move`. C'est pareil pour `"platformer:jump"` et `"platformer:climb"`.
