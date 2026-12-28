# Ennemis et pièces

Un comportement est une ligne dans la fabrique d'un acteur. Vous écrivez l'acteur, sa taille et son image ; le comportement lui donne son rôle dans le jeu.

## Ennemis

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement, useStompable, useStomper } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useStomper(movement, { onHurt: movement.respawn });
});

export const Slime = defineActor("slime", () => {
  useKinematicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});
```

Le héros tombe sur le slime : le slime meurt, et le héros rebondit. Tout autre contact blesse le héros : ici, il revient à son [point de retour](./make-a-level.md#ou-le-heros-revient).

**Le héros ne connaît aucune classe d'ennemi.** Il regarde le groupe de ce qu'il touche, puis envoie un événement. Un ennemi de votre jeu a donc besoin de deux choses : un collider dans `Groups.enemy`, et `useStompable`.

`useStomper` est pour le héros. `StomperOptions` est le type de ses options :

| Option | Défaut | Ce qu'elle fait |
|---|---|---|
| `bounce` | 400 | Vitesse du héros vers le haut après un écrasement |
| `onHurt(enemy, contact)` | rien | Votre réponse à une blessure : une vie en moins, un retour au départ |

`contact.normalX` pointe vers le héros, de -1 à 1. Ceci le repousse donc en arrière :

```ts
useStomper(movement, {
  onHurt: (_enemy, contact) => movement.launch({ x: contact.normalX * 300, y: -300 }),
});
```

- Un ennemi qui reste contre le héros le blesse une fois. Il le blesse à nouveau après que les deux se sont séparés.
- Deux ennemis touchés au même pas comptent tous les deux : deux événements.
- Sur une pente, un côté de 45 degrés ou moins compte comme le dessus. Un côté plus raide blesse.

### Écrire le vôtre

`useStompable(fn)` appelle `fn` au lieu de terminer l'ennemi. Un boss avec trois vies :

```ts
import { defineActor, useSelf } from "@gwenjs/core/actor";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { Groups, useStompable } from "@gwenjs/platformer-2d";

export const Boss = defineActor("boss", () => {
  const self = useSelf();
  let lives = 3;
  useKinematicBody();
  useBoxCollider({ w: 80, h: 80, group: Groups.enemy });
  useStompable(() => {
    lives -= 1;
    if (lives === 0) self.release();
  });
});
```

`fn` reçoit l'id du héros. Elle s'exécute à la fin de la frame : un son ou un score qui écoute `platformer:stomp` trouve encore l'ennemi à sa place. Si deux héros se posent dans la même frame, elle s'exécute une fois.

Un acteur de `Groups.enemy` sans `useStompable` survit : le héros rebondit dessus sans fin.

## Aller et retour

`usePatrol` déplace un acteur entre deux endroits. Il crée le corps cinématique de l'acteur : n'en ajoutez pas un autre.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";

export const Walker = defineActor("walker", () => {
  usePatrol({ from: 100, to: 400, speed: 80 });
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});

export const Lift = defineActor("lift", () => {
  usePatrol({ from: 0, to: 200, speed: 60, vertical: true });
  useBoxCollider({ w: 160, h: 20, oneWay: true, group: Groups.ground });
});
```

L'ascenseur porte le héros, vers le haut, le bas, la gauche ou la droite. Avec `oneWay`, le héros le traverse en sautant par-dessous.

`PatrolOptions` est le type de ses options :

| Option | Ce que c'est |
|---|---|
| `from`, `to` | Les deux bouts, en unités du monde : deux x, ou deux y avec `vertical`. Le centre de l'acteur y fait demi-tour. Quand la durée d'un pas change, il peut dépasser d'une partie d'un pas |
| `speed` | En unités du monde par seconde. Sous 0, il va d'abord vers `from` |
| `vertical` | `true` : de haut en bas. Par défaut : de gauche à droite |

Il donne le corps : `body.velocity.x` dit de quel côté regarde un ennemi qui marche.

## Pièces

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useCoin } from "@gwenjs/platformer-2d";

export const Coin = defineActor("coin", () => {
  useCoin({ w: 30, h: 30 });
});
```

Un héros qui touche la pièce la prend : `platformer:coin` est envoyé, et la pièce se termine, ou retourne dans son pool. `useCoin` crée la zone de `w` sur `h` unités autour de l'acteur : n'ajoutez pas votre propre collider.

- **Un héros est tout acteur avec un collider dans `Groups.hero`**, déplacé par le kit ou par votre jeu. Une caisse, un ennemi ou un sol ne prend rien, même une caisse sans aucun groupe.
- **Donnez un groupe à chaque collider du héros.** Un héros qui en a un deuxième, comme la zone d'une attaque, ne prend rien quand celui-ci n'a pas de groupe : donnez-lui `Groups.prop`.
- La zone ne tourne pas avec l'acteur.
- Une pièce est prise une fois dans sa vie. Si deux héros la touchent au même pas, un seul l'obtient.

### Écrire la vôtre

`onTake` remplace la fin de la pièce. `CoinOptions` est le type des options. Un cœur qui donne une vie, puis se termine :

```ts
import { defineActor, useSelf } from "@gwenjs/core/actor";
import type { EntityId } from "@gwenjs/core";
import { useCoin } from "@gwenjs/platformer-2d";

export const Heart = defineActor("heart", (props: { heal: (hero: EntityId) => void }) => {
  const self = useSelf();
  useCoin({
    w: 24,
    h: 24,
    onTake: (hero) => {
      props.heal(hero);
      self.release();
    },
  });
});
```

Il envoie quand même `platformer:coin` : un compteur de pièces le compte.

## Score

```ts
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { useScore } from "@gwenjs/platformer-2d";

export const ShowScore = defineSystem("show-score", () => {
  const score = useScore({ coin: 10, stomp: 100 });
  onUpdate(() => {
    document.title = `Score ${score.points}`;
  });
});
```

`useScore` compte les points de la scène, et les donne. `ScoreOptions` dit ce que vaut chaque chose :

| Option | Défaut | Points pour |
|---|---|---|
| `coin` | 1 | `platformer:coin` |
| `stomp` | 0 | `platformer:stomp` |

- Il écoute les événements, donc il n'a pas besoin de physique : une pièce à vous qui envoie `platformer:coin` compte aussi.
- `Score` est le store qui garde les points. `useStore(Score)`, de `@gwenjs/core/store`, les lit et les écrit partout dans la scène, sans compter.
- Chaque scène commence à 0. Dans un [monde](./many-levels.md#ce-qui-reste), le score continue d'un niveau à l'autre. Pour un autre score de tout le jeu, écoutez les événements dans un store à vous.
- Appelé deux fois dans une scène, il compte une fois : ce sont les options du premier appel qui comptent. Il compte jusqu'à la fin de la scène, même quand un appelant est en pause ou se termine.
- Un replay qui refait un pas peut renvoyer ses événements : les points de ce pas comptent alors deux fois.

### À l'écran

`ScoreText` montre les points en haut à gauche de l'écran : `SCORE 0`. Donnez-le à votre niveau :

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel, useScore } from "@gwenjs/platformer-2d";
import { ScoreText } from "@gwenjs/platformer-2d/hud";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  useScore({ coin: 10, stomp: 100 });
  usePlatformerLevel(cave, { hero: Hero, block: Block, score: ScoreText });
});
```

- Il compte tout seul : sans la ligne `useScore`, une pièce vaut 1 et un ennemi 0.
- Il n'a besoin ni de physique ni de niveau : `useActor(ScoreText).spawn()` marche dans toute scène.
- Il écrit avec `#gwen/hud`, une entrée que donne un renderer comme `@gwenjs/renderer-html`. Sans renderer dans `modules`, le build s'arrête sur ce nom. Un jeu qui n'importe pas `@gwenjs/platformer-2d/hud` ne la demande jamais.
- Pour une autre couleur ou une autre police, écrivez du CSS. Avec `@gwenjs/renderer-html`, le texte a l'attribut `data-gwen-hud` :

```css
[data-gwen-hud="score"] {
  color: gold;
}
```

- Pour d'autres mots ou un autre coin, écrivez votre acteur :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { onRender } from "@gwenjs/core/system";
import { useScore } from "@gwenjs/platformer-2d";
import { useHudText } from "@gwenjs/renderer-html/hud";

export const Coins = defineActor("coins", () => {
  const score = useScore();
  const text = useHudText("coins", "top-right");
  onRender(() => text.set(`${score.points} pièces`));
});
```

## Événements

| Événement | Arguments | Quand |
|---|---|---|
| `platformer:stomp` | `enemy`, `hero` | Le héros se pose sur un ennemi |
| `platformer:hurt` | `hero`, `enemy` | Un ennemi touche le héros ailleurs |
| `platformer:coin` | `coin`, `hero` | Le héros prend une pièce |

Un événement peut être envoyé une fois de plus quand un replay refait le même pas.
