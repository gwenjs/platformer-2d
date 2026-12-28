# Acteurs prêts

Un héros, une porte et cinq acteurs qui jouent un [niveau](./make-a-level.md), sans aucune image : chacun est dessiné comme une boîte de sa taille. Vous jouez donc votre niveau avant d'avoir le moindre dessin.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d @gwenjs/input @gwenjs/renderer-html
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  modules: [
    physics2d(),
    input({ contexts: { "platformer:controls": createPlatformerContext() } }),
    rendererHtml(),
  ],
});
```

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Platform, enemy: Enemy, coin: Coin });
});
```

| Acteur | Ce que c'est | Couleur | Props |
|---|---|---|---|
| `Hero` | 20 unités sur 40. Court et saute avec les [touches du kit](./getting-started.md#commandes), et tue un ennemi sur lequel il atterrit. Un ennemi qui le blesse le renvoie à son dernier point de retour, ou à son départ | vert | `HeroProps` |
| `Block` | Un sol ou un mur. Un acteur tient plusieurs boîtes | brun | `BlockProps` |
| `Platform` | Va et vient, et porte le héros, qui la traverse en sautant par-dessous | orange | `PlatformProps` |
| `Enemy` | 40 unités sur 40. Va et vient, blesse le héros, et meurt quand le héros atterrit dessus | rouge | `EnemyProps` |
| `Coin` | 30 unités sur 30, ronde. Un héros la prend une fois | jaune | aucune |
| `RespawnPoint` | La taille du niveau, ou 40 sur 60. Un héros qui l'a touché [y revient](./make-a-level.md#ou-le-heros-revient) | vert clair | `RespawnPointProps` |
| `Door` | Pour un jeu à [plusieurs niveaux](./many-levels.md) : elle dit quand un héros la passe | brun clair | `DoorProps` |

- `useActor(Coin).spawn({ at: [500, 160] })` en crée une sans niveau. Les [props](./make-a-level.md#ce-que-recoivent-vos-acteurs) sont celles d'un niveau.
- Les six marchent avec tout héros qui a un collider dans `Groups.hero`. Pour tuer un ennemi ou être blessé par lui, votre héros a besoin de `useStomper`.
- **Ils demandent un renderer.** Ils dessinent avec `#gwen/visual`, une entrée que donne un renderer comme `@gwenjs/renderer-html`. Sans renderer dans `modules`, le build s'arrête sur ce nom. Un jeu qui ne les importe pas n'en a pas besoin.
- Le [score à l'écran](./enemies-and-coins.md#a-l-ecran), `ScoreText`, est prêt aussi. Il est dans `@gwenjs/platformer-2d/hud`, et il demande un renderer qui donne `#gwen/hud`.
- Avec un seul niveau, un héros qui en sort par le bas tombe sans fin : fermez le niveau avec des blocs, ou [faites-le revenir](./make-a-level.md#ou-le-heros-revient). Un [monde](./many-levels.md#ce-qui-reste) le fait revenir lui-même.

## En changer un

Pour une image ou une autre couleur, [donnez-lui un look](./give-it-your-art.md). Un acteur n'a pas d'option pour sa taille. Chacun réunit les comportements des [ennemis et pièces](./enemies-and-coins.md) et un collider, en moins de 15 lignes : écrivez donc le vôtre. Un ennemi deux fois plus large :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";
import type { EnemyProps } from "@gwenjs/platformer-2d";

export const Tank = defineActor("tank", (props: EnemyProps) => {
  usePatrol(props);
  useBoxCollider({ w: 80, h: 40, group: Groups.enemy });
  useStompable();
});
```
