# Votre premier jeu de plateforme

Vous partez d'un petit jeu, puis vous le changez : un niveau, un ennemi, et un saut plus haut. Il vous faut [Node](https://nodejs.org) 22.12 ou plus, et un éditeur qui connaît TypeScript, comme VS Code.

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

## Continuer

- [Plusieurs niveaux](./many-levels.md) : un niveau à vous, et la porte qui y mène.
- [Ennemis et pièces](./enemies-and-coins.md) : un boss, un cœur, les points de chaque chose.
- [Plus de mouvements](./more-moves.md) : un double saut, une ruée, une échelle.
- [Mettez vos images](./give-it-your-art.md) : vos propres images.
- `npm run build` écrit le jeu dans `dist/` : mettez ce qu'il contient à la racine de n'importe quel serveur web. Les lignes `[gwen:features]` qu'il affiche ne sont pas des erreurs.
