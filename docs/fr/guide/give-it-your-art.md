# Mettez vos images

Les [acteurs prêts](./ready-actors.md) sont des boîtes. Donnez une image à chacun, en une ligne.

## Des images pour les acteurs prêts

Les images viennent de `@gwenjs/sprite` : une image, ou une planche avec un clip pour chaque état.

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy } from "@gwenjs/platformer-2d/actors";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { defineSheet, image, sprite } from "@gwenjs/sprite";
import brick from "../art/brick.png";
import hero from "../art/hero.png";
import slime from "../art/slime.png";
import { cave } from "../levels/cave";

const knight = defineSheet({
  image: hero,
  frame: [20, 20],
  columns: 4,
  w: 40,
  h: 40,
  clips: {
    idle: { frames: [0, 1], fps: 2 },
    run: { frames: [2, 3, 4, 5], fps: 12 },
    jump: { frames: [6] },
    fall: { frames: [7] },
  },
});

export const Level = defineScene("Level", () => {
  usePlatformerLooks({
    hero: sprite(knight),
    enemy: image(slime),
    block: image(brick, { repeat: [20, 20] }),
  });
  usePlatformerLevel(cave, { hero: Hero, block: Block, enemy: Enemy, coin: Coin });
});
```

`usePlatformerLooks` vaut pour la scène qui l'appelle, avant ou après le niveau. `PlatformerLooks` est le type de ce qu'elle prend :

| Look | Ses états | Taille qu'il reçoit |
|---|---|---|
| `hero` | `"idle"`, `"run"`, `"jump"`, `"fall"` | 20 sur 40 |
| `enemy` | `"walk"`. Il regarde du côté où il va, et à droite quand il monte et descend | 40 sur 40 |
| `coin` | `"idle"` | 30 sur 30 |
| `platform` | `"idle"` | Celle du niveau |
| `respawn` | `"idle"` | Celle du niveau : 40 sur 60 |
| `door` | `"idle"` | Celle que vous lui donnez |
| `block` | `"idle"`. Chaque bloc est dessiné à part, à sa taille | Celle du niveau |

- Un acteur sans look reste une boîte. Un acteur à vous en prend un avec [`useActorLook`](#votre-propre-acteur-avec-ces-looks).
- **Un clip qui manque est une erreur de type.** Donnez un autre clip à l'état : `sprite(slimes, { walk: "run" })`.
- **Un niveau commence quand ses images sont là**, et celles des autres niveaux ne sont pas chargées. Une image qui ne se charge pas arrête le niveau, avec l'erreur `CORE:SCENE_PRELOAD_FAILED`.
- Avec `repeat`, une brique a la même taille dans un mur de n'importe quelle taille.
- Un second appel ajoute ses looks au premier : un appel pour ce que vos niveaux partagent, un pour ce niveau.
- Il faut un renderer qui dessine des images, comme `@gwenjs/renderer-html`. Un jeu qui n'importe pas `@gwenjs/platformer-2d/looks` n'en charge aucune.

Un look peut être une fonction à vous : voir [Un look](#un-look).

## Votre propre héros

Pour dessiner votre propre héros, écrivez son acteur. Il dit **ce qu'il fait** et **de quel côté il regarde**, et votre code le dessine.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBox } from "#gwen/visual";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useHeroSubject, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const size = { w: 20, h: 40 };
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ ...size, group: Groups.hero });

  const subject = useHeroSubject(movement, size);
  const body = useBox({ ...size, color: "#2a9d8f" });
  onUpdate(() => body.set({ color: subject.state === "fall" ? "#e76f51" : "#2a9d8f" }));
});
```

`#gwen/visual` est le renderer de `modules` dans votre `gwen.config.ts`, quel qu'il soit. Appelez `useHeroSubject` après le mouvement et ses ajouts. Il donne un `LookSubject`, ce que lit un look :

| Champ | Ce qu'il dit |
|---|---|
| `state` | Un `HeroState` : `"idle"` (immobile), `"run"` (court), `"jump"` (monte) ou `"fall"` (tombe) |
| `facing` | -1, à gauche, ou 1, à droite |
| `w`, `h`, `order` | Ce que vous avez donné. `order` est la place parmi les autres ; vous pouvez l'omettre |

Lisez-le à chaque pas : l'objet reste le même, et ses champs changent.

## Votre propre acteur, avec ces looks

`useActorLook` dessine votre acteur avec le look que sa scène donne à `usePlatformerLooks`, sous le nom que vous demandez. Remplacez un acteur prêt par le vôtre, et son image reste :

```ts
import { useActorLook } from "@gwenjs/platformer-2d/looks";

useActorLook("hero", useHeroSubject(movement, size), { color: "#2a9d8f" });
useActorLook("coin", { w: 30, h: 30, state: "idle", facing: 1 }, { color: "#ffd166", round: true });
```

- Les noms et leurs états sont ceux de [`PlatformerLooks`](#des-images-pour-les-acteurs-prets). Un autre nom est une erreur de type : pour un acteur qui n'est pas dans cette liste, appelez son look vous-même, `image(boss)({ w: 80, h: 80, state: "idle", facing: 1 })`.
- Un héros avec [un état pour un mouvement](#un-etat-pour-un-mouvement) a plus d'états que le look de la scène n'en dessine. Appelez son look vous-même.
- Quand la scène ne donne pas de look pour ce nom, l'acteur est une boîte de la taille de son sujet, de la couleur que vous donnez.
- Appelez-le dans la factory de l'acteur. Hors d'un acteur, c'est l'erreur `CORE:OUTSIDE_ACTOR_CONTEXT`.

## Ce que disent les états

Ils viennent de la façon dont le héros **bouge**, pas des touches.

- Un héros que le joueur pousse contre un mur est `idle` : il ne court pas.
- `jump` est toute montée : un saut, un ressort, le rebond sur un ennemi. `fall` est toute descente.
- Aucun état ne clignote : chacun dure 0,05 s ou plus, dans un saut sous un plafond bas aussi. Un héros qui perd le sol, ou qui est arrêté, pendant moins que cela garde son état. Un état se montre donc jusqu'à 0,05 s en retard quand un autre vient de commencer, et un mouvement plus court peut ne pas se montrer.
- `facing` est le côté où va le héros, et reste quand il s'arrête. Dans un saut depuis un mur, il regarde à l'opposé du mur, même avec la touche encore vers le mur. `movement.facing` est le côté que le joueur demande.
- Une plateforme qui ramène le héros en arrière aussi vite qu'il court le rend `idle` : il reste sur place.

## Un état pour un mouvement

Donnez chaque [mouvement](./more-moves.md) qui a une image, sous le nom que vous voulez. C'est l'état tant que le mouvement est actif, [0,05 s en retard au plus](#ce-que-disent-les-etats) :

```ts
const slide = useWallSlide(movement);
const climb = useLadder(movement);
const subject = useHeroSubject(movement, { w: 20, h: 40, moves: { slide, climb } });
// subject.state: "idle" | "run" | "jump" | "fall" | "slide" | "climb"
```

Un mouvement que vous ne donnez pas est un `run`, un `jump` ou un `fall` : quatre images suffisent donc à tout héros. `HeroSubjectOptions` est le type des options.

## Un look

Un look est une fonction qui dessine un sujet. `Look` est son type, avec les états qu'il sait dessiner. TypeScript vous arrête quand il en manque un :

```ts
import type { Look } from "@gwenjs/platformer-2d";

declare const knight: Look<"idle" | "run" | "jump">;
knight(subject); // Erreur : ce look ne connaît pas "fall".
```

Il tourne une fois, dans la factory de l'acteur : il peut appeler `useBox`, `onUpdate` ou ce qui n'existe que dans un renderer. `usePlatformerLooks({ hero: monLook })` le donne au héros prêt.
