# Votre premier jeu de plateforme

Vous partez d'un petit jeu, puis vous le changez : un niveau, un ennemi, un deuxième niveau avec sa porte, et un ennemi à vous. Il vous faut [Node](https://nodejs.org) 22.12 ou plus, et un éditeur qui connaît TypeScript, comme VS Code.

## Créer le jeu

Le kit n'est pas encore publié : cette commande marche à partir de la première version.

```sh
npx @gwenjs/cli init my-game --preset platformer-2d
cd my-game
npm install
npm run dev
```

Ouvrez `http://localhost:3000`. Les flèches gauche et droite font courir, et la barre d'espace fait sauter. Prenez les pièces, sautez sur le slime, et passez la porte.

Laissez le jeu ouvert, et ouvrez le dossier `my-game` dans votre éditeur. Chaque fois que vous enregistrez un fichier, le jeu le montre aussitôt.

Le kit est une ligne de `gwen.config.ts` : `platformer()` apporte la physique, la caméra, les touches et le renderer. Ses [options](./getting-started.md#en-une-ligne) les changent : avec `platformer({ gravity: 900 })`, chaque saut est plus haut.

## Votre premier niveau

Un niveau est une liste d'endroits. Mettez ceci dans `src/levels/meadow.ts`, à la place de tout ce qu'il contient :

```ts
// src/levels/meadow.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const meadow = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [700, 600], w: 1700, h: 600 },
    { at: [300, 220], w: 120, h: 40 },
    { at: [500, 140], w: 120, h: 40 },
  ],
  coins: [
    [300, 170],
    [500, 90],
  ],
} satisfies WorldLevel;
```

- `at` est le centre d'une chose, `[x, y]`. Un `x` plus grand est plus à droite, et un `y` plus grand est **plus bas**.
- Le premier bloc est le sol. Son centre est à 600 et il est haut de 600 : son dessus est donc à 300. Le héros est haut de 40 : à 280, ses pieds sont sur le sol.
- Les deux autres blocs sont des marches. Un saut monte d'environ 125 : la première marche est 100 au-dessus du sol, et la deuxième 80 au-dessus de la première.

Déplacez une pièce, et enregistrez. Puis écrivez `coin` à la place de `coins` : votre éditeur le souligne, et dit quel nom il connaît. Remettez `coins`.

## Un ennemi, et un saut plus haut

Un ennemi fait des allers et retours, d'un x `from` à un autre `to`. `speed` est en unités par seconde. Le slime blesse le héros par le côté : le héros est alors de retour à son départ. Un saut sur la tête du slime le bat.

```ts
// src/levels/meadow.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const meadow = {
  hero: { at: [0, 280], jump: 700 },
  blocks: [
    { at: [700, 600], w: 1700, h: 600 },
    { at: [300, 220], w: 120, h: 40 },
    { at: [500, 140], w: 120, h: 40 },
  ],
  enemies: [{ at: [900, 280], from: 800, to: 1200, speed: 60 }],
  coins: [
    [300, 170],
    [500, 90],
  ],
} satisfies WorldLevel;
```

`jump` est la vitesse d'un saut : 600 quand vous ne l'écrivez pas. Avec 700, le héros monte d'environ 170. [Déplacer un héros](./move-a-hero.md#les-reglages) donne les autres réglages.

## Un deuxième niveau

Créez un fichier, `src/levels/tower.ts`. Ses blocs sont les marches d'une tour, avec un trou entre deux marches : un héros qui y tombe est de retour à son départ. Le saut est de nouveau celui du kit, car le 700 est pour le héros de la prairie seulement.

```ts
// src/levels/tower.ts
import type { WorldLevel } from "@gwenjs/platformer-2d/world";

export const tower = {
  hero: { at: [0, 280] },
  blocks: [
    { at: [100, 600], w: 400, h: 600 },
    { at: [460, 560], w: 160, h: 680 },
    { at: [700, 520], w: 160, h: 760 },
    { at: [1060, 480], w: 400, h: 840 },
  ],
  coins: [
    [460, 180],
    [700, 100],
  ],
} satisfies WorldLevel;
```

Aucune porte n'y mène encore. `src/world.ts` contient les niveaux et leurs portes. Mettez ceci à la place de tout ce qu'il contient :

```ts
// src/world.ts
import { defineWorld } from "@gwenjs/platformer-2d/world";
import { cave } from "./levels/cave";
import { meadow } from "./levels/meadow";
import { tower } from "./levels/tower";

export const world = defineWorld({
  start: "meadow",
  levels: { meadow, tower, cave },
  doors: [
    { from: "meadow", at: [1500, 270], to: "tower" },
    { from: "tower", at: [1200, 30], to: "cave" },
    { from: "cave", at: [1460, 270], to: "meadow" },
  ],
});
```

Passez la porte de la prairie : vous êtes dans votre tour. Un mauvais nom dans `from` ou `to` est souligné, comme dans un niveau. [Plusieurs niveaux](./many-levels.md) en dit plus : un endroit où arriver, ce qui reste d'un niveau à l'autre, une animation en chemin.

## Un ennemi à vous

Le slime est un acteur du kit. Un acteur à vous fait ce que vous voulez : cette chauve-souris est battue en deux sauts, et devient rouge après le premier. Créez un fichier, `src/actors/Bat.ts` :

```ts
// src/actors/Bat.ts
import { useBox } from "#gwen/visual";
import { defineActor, useSelf } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";
import type { EnemyProps } from "@gwenjs/platformer-2d";

export const Bat = defineActor("bat", (props: EnemyProps) => {
  const self = useSelf();
  const size = { w: 40, h: 30 };
  const picture = useBox({ ...size, color: "#3d348b" });
  usePatrol(props);
  useBoxCollider({ ...size, group: Groups.enemy });

  let lives = 2;
  useStompable(() => {
    lives -= 1;
    picture.set({ color: "#e63946" });
    if (lives === 0) self.release();
  });
});
```

- `props` est ce que le niveau dit d'un ennemi : `from`, `to` et `speed`. `usePatrol` fait le corps de la chauve-souris, et le déplace avec eux.
- `useBoxCollider` est sa forme : ce que le héros touche. Le groupe `enemy` lui permet de blesser le héros.
- `useStompable` lance votre code chaque fois que le héros tombe dessus.
- `useBox` dessine une boîte, et `picture.set` change sa couleur.

Puis donnez-la à la scène, là où était `Enemy`. Mettez ceci dans `src/scenes/Level.ts`, à la place de tout ce qu'il contient :

```ts
// src/scenes/Level.ts
import { use2DCamera } from "@gwenjs/camera2d";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin, Door, Platform } from "@gwenjs/platformer-2d/actors";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { useWorldLevel } from "@gwenjs/platformer-2d/world";
import { useHudText } from "@gwenjs/renderer-html/hud";
import { Bat } from "../actors/Bat";
import { looks } from "../looks";
import { sounds } from "../sounds";
import { world } from "../world";
import "../style.css";

export const Level = defineScene("Level", (self) => {
  usePlatformerLooks(looks);
  usePlatformerSounds(sounds);
  const { hero, cameraBounds } = useWorldLevel(world, self, {
    hero: Hero,
    block: Block,
    platform: Platform,
    enemy: Bat,
    coin: Coin,
    door: Door,
    score: ScoreText,
  });
  useHudText("keys", "top-right").set("Arrows: run\nSpace: jump");

  const camera = use2DCamera({ bounds: cameraBounds });
  onEnter(() => camera.follow(hero.entityId));
});
```

Tous les ennemis de vos niveaux sont maintenant des chauves-souris. Sautez sur l'une d'elles, deux fois.

## Continuer

- [Ennemis et pièces](./enemies-and-coins.md) : un boss, un cœur, les points de chaque chose.
- [Plus de mouvements](./more-moves.md) : un double saut, une ruée, une échelle.
- [Mettez vos images](./give-it-your-art.md) : vos propres images.
- `npm run build` écrit le jeu dans `dist/` : mettez ce qu'il contient à la racine de n'importe quel serveur web. Les lignes `[gwen:features]` qu'il affiche ne sont pas des erreurs.

## Licence

Le code de cette page est sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), comme le jeu dont vous partez : utilisez-le pour tout, sans condition. Le kit qu'il importe est sous MPL-2.0. Votre jeu est à vous : donnez-lui la licence que vous voulez.
