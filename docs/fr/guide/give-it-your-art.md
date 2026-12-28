# Mettez vos images

Les [acteurs prêts](./ready-actors.md) sont des boîtes. Pour dessiner votre propre héros, écrivez son acteur. Il dit **ce qu'il fait** et **de quel côté il regarde**, et votre code le dessine.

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
