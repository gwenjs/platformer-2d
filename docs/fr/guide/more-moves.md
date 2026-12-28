# Plus de mouvements

Un mouvement est une ligne dans le héros, après `usePlatformerMovement`. Ceux que vous n'importez pas n'ajoutent rien à votre jeu.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useDoubleJump, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/player";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useDoubleJump(movement);
});
```

Chaque mouvement rend ses `settings` : écrivez dans l'un d'eux, et le pas suivant le lit.

## Double saut

`useDoubleJump(movement)` donne un saut de plus en l'air, prêt à nouveau à chaque contact avec le sol. `platformer:jump` dit `"air"`. Un héros d'une réserve revient avec lui ; un `teleport` en l'air ne le rend pas.

| Réglage | Par défaut | Ce qu'il fait |
|---|---|---|
| `extra` | 1 | Sauts en l'air avant de toucher le sol. 0 : aucun |

`DoubleJumpSettings` est leur type. Un pouvoir que le héros gagne commence à 0 :

```ts
const doubleJump = useDoubleJump(movement, { extra: 0 });
return { learnDoubleJump: () => void (doubleJump.settings.extra = 1) };
```

Il ne demande que `airJump` et `onLand` : il marche aussi sur `createPlatformerMotion`.

## Qui passe d'abord

**L'ordre de vos appels ne change rien.** Chaque mouvement a sa propre [priorité](./move-a-hero.md#vos-propres-mouvements) :

| Mouvement | Priorité | Pourquoi là |
|---|---|---|
| `useDoubleJump` | -40 | Dernier : un saut qui vient d'ailleurs ne le dépense pas |

Une règle de votre jeu a la priorité 0, elle passe donc avant eux tous. Donnez-lui un autre nombre pour la mettre après l'un d'eux, -50 par exemple.
