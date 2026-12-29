# Plus de mouvements

Un mouvement est une ligne dans le héros, après `usePlatformerMovement`. Ceux que vous n'importez pas n'ajoutent rien à votre jeu.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, useDoubleJump, usePlatformerMovement, useWallSlide } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  const movement = usePlatformerMovement({ intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useDoubleJump(movement);
  useWallSlide(movement);
});
```

Chaque mouvement rend ses `settings` : écrivez dans l'un d'eux, et le pas suivant le lit. Tous sauf le double saut donnent aussi `active`, `true` quand le mouvement a eu le dernier pas : pour une image ou un son. `PlatformerMove` est le type de ceux-là.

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

## Glissade sur un mur

Avec `useWallSlide(movement)`, un héros que le joueur pousse contre un mur tombe lentement. Un saut à cet endroit s'éloigne du mur, aussi haut qu'un saut depuis le sol.

| Réglage | Par défaut | Ce qu'il fait |
|---|---|---|
| `speed` | 80 | La chute la plus rapide le long du mur. 0 : le héros s'y tient |
| `push` | 300 | Vitesse qui l'éloigne du mur, quand il en saute |
| `pushTime` | 0.15 | Le joueur dirige à nouveau ce temps après ce saut. À 0.15, le héros peut escalader un seul mur ; à 0.4, il lui en faut deux |

`WallSlideSettings` est leur type. Les vitesses sont en unités du monde par seconde, les temps en secondes.

- **Un mur est ce qui arrête le héros** : un bloc, une grille de tuiles, une caisse aussi.
- Le héros connaît un mur un pas après avoir poussé contre lui.
- Le saut marche encore pendant le `coyoteTime` du mouvement après que le héros a quitté le mur : un joueur qui se tourne puis saute l'obtient. Chaque contact avec un mur donne un saut.
- Un saut depuis un mur est complet : relâcher le bouton ne le coupe pas.
- Pour la glissade, un nouvel `x` donné par `launch` est un coup : elle lâche le mur. Pour modeler la course, une accélération ou une limite, écrivez le `x` de l'intention ou `settings.run`.

## Ruée

Avec `useDash(movement, { pressed })`, le héros file tout droit du côté où il regarde. `pressed` est la seule option à donner : elle dit `true` au pas de l'appui seulement. Le kit n'a pas de touche pour elle. Avec `@gwenjs/input`, c'est une action de votre jeu :

```ts
// src/controls.ts
import { bind, defineAction, defineInputContext, Keys } from "@gwenjs/input";

export const Dash = defineAction("dash", { type: "button" });
export const myControls = defineInputContext("my-controls", {
  priority: 0,
  bindings: [bind(Dash, Keys.X)],
});
```

Listez-les dans `gwen.config.ts`. Les touches du kit restent :

<<< ../../../fixtures/four-moves/gwen.config.ts

Puis, dans le héros :

```ts
const input = usePlayer(); // de "@gwenjs/input"
useDash(movement, { pressed: () => input.action(Dash).isJustTriggered });
```

Avec une glissade, la ruée peut quitter le mur. Dans une glissade, la vitesse du héros va vers le mur, même quand le joueur se tourne au pas de l'appui, sauf si un coup arrive au même pas :

```ts
const slide = useWallSlide(movement);
useDash(movement, {
  pressed: () => input.action(Dash).isJustTriggered,
  side: () => (slide.active ? -movement.velocity.x : movement.facing),
});
```

| Réglage | Par défaut | Ce qu'il fait |
|---|---|---|
| `speed` | 720 | Vitesse de la ruée |
| `time` | 0.15 | Sa durée. Le héros avance de `speed * time`, 108 unités ici, à chaque fréquence d'images |
| `cooldown` | 0.4 | Temps entre le début d'une ruée et la suivante |

`DashOptions` est le type des options, `DashSettings` celui des réglages.

- **Elle ne traverse aucun mur**, même mince, même à 30 pas par seconde.
- En l'air elle part une fois, puis à nouveau après avoir touché le sol.
- Elle va où le héros regarde. Dans une glissade, c'est dans le mur. Donnez `side` pour le quitter : sous 0 à gauche, au-dessus de 0 à droite.
- Ce qui donne une autre vitesse au héros l'arrête : un coup, un ressort, un `teleport`.
- Un saut demandé pendant la ruée part à sa fin, si `jumpBuffer` le garde encore.

## Échelle

Avec `useLadder(movement)`, un héros grimpe à ce qui est dans `Groups.ladder`. Une échelle est un endroit, pas un obstacle :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useStaticBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Ladder = defineActor("ladder", () => {
  useStaticBody();
  useBoxCollider({ w: 40, h: 300, group: Groups.ladder });
});
```

| Réglage | Par défaut | Ce qu'il fait |
|---|---|---|
| `speed` | 120 | Vitesse de la montée, et sur le côté sur l'échelle |

`LadderSettings` est leur type. Le sens vient du `y` de l'intention, que `usePlayerIntent` lit dans `Climb` : les flèches du haut et du bas.

- Le héros est sur l'échelle quand son **centre** y est. Une grille de tuiles dans `Groups.ladder` est une échelle aussi.
- Haut ou bas la prend, depuis le sol ou dans une chute, pas dans une montée. Sur une échelle, la flèche du haut grimpe et ne saute pas.
- Sans touche, le héros y reste suspendu : la gravité s'arrête.
- **Pour la quitter** : un saut, ou gauche et droite. La barre d'espace saute, même avec la flèche du haut enfoncée. Après un saut ou un coup, c'est-à-dire tout `launch` qui donne une vitesse, le héros reprend l'échelle à un nouvel appui.
- En haut, le héros s'arrête. Pour qu'il marche sur une plateforme, faites l'échelle plus haute qu'elle d'un héros.
- Une échelle ne rend ni le double saut ni la ruée : un contact avec le sol le fait.

## Qui passe d'abord

**L'ordre de vos appels ne change rien.** Chaque mouvement a sa propre [priorité](./move-a-hero.md#vos-propres-mouvements) :

| Mouvement | Priorité | Pourquoi là |
|---|---|---|
| `useDash` | -10 | L'échelle et la glissade prennent chaque pas : une ruée qui les attend ne part pas |
| `useLadder` | -20 | Le joueur la demande avec une touche. Un saut depuis elle ne dépense pas le double saut |
| `useWallSlide` | -30 | La glissade prend chaque pas : ce que le joueur demande passe avant elle |
| `useDoubleJump` | -40 | Dernier : un saut depuis un mur ne le dépense pas |

Une règle de votre jeu a la priorité 0, elle passe donc avant eux tous : un héros assommé ne fait pas de ruée. Donnez-lui un autre nombre pour la mettre entre deux mouvements, -35 par exemple.
