# Déplacer un héros

Une ligne donne un héros qui court et qui saute, sur le contrôleur de personnage de `@gwenjs/physics2d` :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  usePlatformerMovement({ intent: usePlayerIntent(), run: 300 });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});
```

`intent` dit ce qui déplace le héros. C'est la seule option à donner : sans elle, TypeScript vous arrête. `usePlayerIntent` lit les [commandes](./getting-started.md#commandes) du kit, pour le premier joueur ou pour celui dont vous donnez le numéro.

Pour plusieurs joueurs, réglez `players` dans `input()`. Ils ont tous les mêmes touches au départ : `activateContext` et `deactivateContext` d'un joueur dans `@gwenjs/input` lui donnent les siennes. Ces autres touches sont un `defineInputContext` avec un nom de votre jeu, lié à `Move`, `Jump` et `Climb`, et ajouté à `contexts` sous ce nom. Un deuxième `createPlatformerContext` ne marche pas : il a le même nom.

## Vos propres touches, ou aucun joueur

`intent` est une fonction, lue une fois à chaque pas. Une IA, une rediffusion ou une cinématique en est une aussi.

```ts
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

const down = new Set<string>();
addEventListener("keydown", (event) => down.add(event.code));
addEventListener("keyup", (event) => down.delete(event.code));

let held = false;
export function myKeys(): PlatformerIntent {
  const jump = down.has("KeyW");
  const jumpPressed = jump && !held;
  held = jump;
  return { x: Number(down.has("KeyD")) - Number(down.has("KeyA")), jumpPressed, jumpHeld: jump };
}
```

| Champ de `PlatformerIntent` | Ce qu'il dit |
|---|---|
| `x` | De -1, gauche, à 1, droite |
| `jumpPressed` | `true` au pas de l'appui seulement |
| `jumpHeld` | `true` tant que le bouton est enfoncé |
| `y` | De -1, en haut, à 1, en bas, comme dans le monde. Vous pouvez l'omettre : seule une échelle le lit |

## Dans le monde

- Le héros s'arrête aussitôt sous un plafond, et s'arrête à un mur. Il ne monte pas une marche, même petite.
- Il monte et descend une pente jusqu'à 45 degrés. Dans une descente raide, un héros plus rapide que par défaut peut quitter le sol un moment quand le jeu tourne à 30 pas par seconde.
- Une plateforme avec un corps cinématique le porte.
- **Il ne pousse pas une caisse.** Un corps dynamique l'arrête comme un mur, et ne bouge pas. Sautez dessus.
- La gravité de `physics2d()` ne le tire pas : le personnage bouge avec sa propre vitesse. `platformer({ gravity })` règle les deux. Dans un jeu sans cette ligne, réglez aussi `gravity` ici quand vous changez celle du monde.
- D'une réserve d'acteurs, il revient sans vitesse. Il garde son dernier côté, et les réglages que vous avez changés.

`usePlatformerMovement` donne un `PlatformerMovement`. `PlatformerMovementOptions` est le type de ses options.

| Membre | Ce que c'est |
|---|---|
| `settings` | Les [réglages](#les-reglages). Écrivez dans l'un d'eux : le pas suivant le lit |
| `velocity`, `facing`, `grounded` | La vitesse, le dernier côté (-1 ou 1), et s'il est debout sur le sol |
| `teleport(x, y)` | Met le héros à un endroit, sans vitesse |
| `respawn()` | Remet le héros au dernier [point de retour](./make-a-level.md#ou-le-heros-revient) qu'il a touché, ou à son départ, sans vitesse |
| `launch`, `airJump`, `takeOver`, `onLand` | [Vos propres mouvements](#vos-propres-mouvements) |
| `body` | Le personnage de `@gwenjs/physics2d` : `body.groundEntity`, `body.onMeet`. Pour le déplacer, prenez le `teleport` ci-dessus |

Il envoie les [événements](./getting-started.md#evenements) `platformer:jump` et `platformer:land`.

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
const movement = usePlatformerMovement({ intent, run: 300 });
movement.settings.jump = 700; // le prochain saut
```

Pour régler tous les héros d'un jeu, écrivez les réglages dans la [ligne du kit](./getting-started.md#en-une-ligne) : `platformer({ gravity: 900 })`. Un jeu qui n'a pas cette ligne les donne au plugin `PlatformerPlugin` :

```ts
// gwen.config.ts
plugins: [
  {
    src: "@gwenjs/platformer-2d",
    export: "PlatformerPlugin",
    options: { gravity: 900 },
  },
],
```

Un mauvais nom ou une mauvaise valeur arrête le build avec la ligne, et le jeu en dev avec le plugin. Un réglage est lu dans le kit, puis le jeu, puis le [monde](./many-levels.md), le [niveau](./make-a-level.md#les-reglages-d-un-niveau) et le héros : le dernier l'emporte.

### À quelle hauteur saute-t-il ?

Pour un saut de `h` unités, écrivez la vitesse à partir de la gravité :

```ts
const gravity = 1500;
const h = 120;
usePlatformerMovement({ intent, gravity, jump: Math.sqrt(2 * gravity * h) });
```

Le héros monte un peu plus haut, d'un demi-pas de la première vitesse : 125 unités ici, à 60 pas par seconde.

## Vos propres mouvements

Le kit a des [mouvements prêts](./more-moves.md) : regardez là d'abord. Un deuxième `onUpdate` qui écrit la vitesse se bat avec le premier. Donnez votre mouvement au kit : il le joue au bon moment du pas.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";
import { dashPressed } from "../keys";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });

  // Un double saut.
  let jumps = 1;
  movement.onLand(() => {
    jumps = 1;
  });
  movement.airJump(() => jumps-- > 0);

  // Une ruée de 0,15 s, tout droit.
  let dash = 0;
  movement.takeOver(({ dt, velocity }) => {
    if (dashPressed()) dash = 0.15;
    dash -= dt;
    if (dash <= 0) return false;
    velocity.x = movement.facing * 900;
    velocity.y = 0;
    return true;
  });

  return {
    // Un coup renvoie le héros. Un ressort est `launch({ y: -900 })`.
    hit: (side: -1 | 1) => movement.launch({ x: side * 300, y: -300 }),
  };
});
```

| Membre | Ce qu'il fait |
|---|---|
| `launch({ x, y })` | Donne une vitesse, depuis partout : entre deux pas, dans `onLand` ou dans une règle. Avec `y: -600`, le héros monte aussi haut qu'avec un saut de 600, et relâcher le bouton ne la coupe pas. Avec `x`, le joueur ne dirige plus avant que le héros touche le sol ou saute. Au sol, `x` sans `y` vers le haut dure un pas : un tapis roulant l'appelle à chaque pas. Un appui en l'air après lui est un saut en l'air, à la vitesse d'un saut |
| `airJump(rule, priority?)` | Demande à `rule` quand le joueur veut sauter sans sol. `true` saute, à `settings.jump`, ou à la vitesse que la règle a donnée à `launch` : un saut mural. Après un `false`, il redemande tant que `jumpBuffer` garde l'appui |
| `takeOver(rule, priority?)` | Demande à `rule` à chaque pas, avant la course et la gravité. Après `true`, la vitesse est celle que la règle a écrite. Écrivez `x` et `y`, comme la ruée ci-dessus : elle avale alors un `launch` venu du dehors, ou d'une règle avant elle. Celui que la règle n'écrit pas garde sa vitesse, même celle d'un `launch` |
| `onLand(fn)` | Appelle `fn` chaque fois que le héros touche le sol |

Une règle est un `PlatformerRule`. Elle reçoit un `PlatformerStep` : `dt`, `intent`, `velocity`, `grounded`. C'est le même objet à chaque pas : copiez-le pour le garder. **La première règle qui répond `true` gagne**, et les suivantes ne sont pas interrogées.

`priority` dit qui est interrogé d'abord : le plus grand. Il vaut 0 si vous n'en donnez pas. Deux règles de même valeur sont interrogées dans l'ordre où vous les ajoutez. Sans lui, une glissade ajoutée avant une ruée prend chaque pas, et la ruée n'entend jamais son bouton.

Un pas se fait dans cet ordre : intention, saut en retard et saut en avance, `takeOver`, course et gravité, saut depuis le sol, `airJump`, coupe du saut court, déplacement.

## Le mouvement seul

La course, le saut en retard, le saut en avance et le saut court sont un petit calcul, `createPlatformerMotion`. Il n'importe rien : vous dites si le héros est au sol, il dit à quelle vitesse va le héros.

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

`PlatformerMotion` est ce que vous obtenez :

| Membre | Ce qu'il fait |
|---|---|
| `step(dt, intent, onGround)` | Fait un pas. Déplacez ensuite le héros de `velocity * dt`. Avec un `dt` de 0, comme dans une pause, il ne fait rien, et un appui à ce moment est perdu |
| `velocity`, `facing` | La vitesse, et le dernier côté : -1 ou 1 |
| `bump()` | Le héros touche un plafond : la montée s'arrête |
| `stop()` | Le héros est ailleurs : pas de vitesse, pas de saut en cours |
| `launch`, `airJump`, `takeOver` | [Vos propres mouvements](#vos-propres-mouvements), comme ci-dessus |
| `onJump(fn)`, `onLand(fn)` | Appelées à un saut, et chaque fois que le héros touche le sol, la première fois aussi |
