# Déplacer un héros

La course, le saut en retard, le saut en avance et le saut court font la sensation d'un jeu de plateforme. Le kit les met dans un petit calcul, `createPlatformerMotion`. Il n'importe rien : vous dites si le héros est au sol, il dit à quelle vitesse va le héros.

## Les réglages

Les vitesses sont en unités du monde par seconde, les temps en secondes. +y va vers le bas.

| Réglage | Par défaut | Ce qu'il fait |
|---|---|---|
| `run` | 240 | Vitesse de la course |
| `jump` | 600 | Vitesse vers le haut au départ d'un saut |
| `gravity` | 1500 | Ce qui tire le héros vers le bas, en unités par seconde au carré |
| `coyoteTime` | 0.1 | Un saut marche encore ce temps après un bord. 0 : jamais |
| `jumpBuffer` | 0.1 | Un appui ce temps avant le sol saute quand même. 0 : jamais |
| `shortJump` | 0.5 | Part de la vitesse vers le haut gardée quand le bouton est relâché tôt. 1 : chaque saut est complet |

`PlatformerMotionSettings` est leur type. Donnez ceux que vous voulez, et changez-en un pendant le jeu : le pas suivant le lit.

```ts
const motion = createPlatformerMotion({ run: 300 });
motion.settings.jump = 700; // le prochain saut
```

### À quelle hauteur saute-t-il ?

Pour un saut de `h` unités, écrivez la vitesse à partir de la gravité :

```ts
const gravity = 1500;
const h = 120;
const motion = createPlatformerMotion({ gravity, jump: Math.sqrt(2 * gravity * h) });
```

Le héros monte un peu plus haut, d'un demi-pas de la première vitesse : 125 unités ici, à 60 pas par seconde.

## Le mouvement seul

Utilisez-le quand votre jeu a ses propres collisions : une grille de tuiles, par exemple. `@gwenjs/physics2d` reste installé, car le kit le demande, mais le jeu que vous construisez ne le contient pas.

```ts
import { defineActor, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { createPlatformerMotion } from "@gwenjs/platformer-2d";
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** Il court à droite sans fin. Un joueur, une IA ou une rediffusion a la même forme. */
const intent: PlatformerIntent = { x: 1, jumpPressed: false, jumpHeld: false };
const FLOOR = 300;

export const Runner = defineActor("runner", () => {
  const place = useTransform();
  const motion = createPlatformerMotion();
  motion.onLand(() => console.log("au sol"));
  let x = 0;
  let y = 0;
  onUpdate((dt) => {
    motion.step(dt, intent, y >= FLOOR);
    x += motion.velocity.x * dt;
    y = Math.min(y + motion.velocity.y * dt, FLOOR);
    place.setPosition(x, y);
  });
});
```

`PlatformerIntent` est ce qui déplace le héros à un pas : `x` de -1, gauche, à 1, droite ; `jumpPressed`, vrai au pas de l'appui seulement ; `jumpHeld`.

`PlatformerMotion` est ce que vous obtenez :

| Membre | Ce qu'il fait |
|---|---|
| `step(dt, intent, onGround)` | Fait un pas. Déplacez ensuite le héros de `velocity * dt`. Avec un `dt` de 0, comme dans une pause, il ne fait rien, et un appui à ce moment est perdu |
| `velocity`, `facing` | La vitesse, et le dernier côté : -1 ou 1 |
| `bump()` | Le héros touche un plafond : la montée s'arrête |
| `stop()` | Le héros est ailleurs : pas de vitesse, pas de saut en cours |
| `onJump(fn)`, `onLand(fn)` | Appelées à un saut, et chaque fois que le héros touche le sol, la première fois aussi |
