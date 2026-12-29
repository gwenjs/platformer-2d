# @gwenjs/platformer-2d

Kit de jeu de plateforme 2D pour GWEN : les règles du genre, sur `@gwenjs/physics2d`. Une ligne de votre jeu apporte le tout :

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
```

- [Votre premier jeu de plateforme](./guide/your-first-platformer.md) : commencez ici
- [Démarrage](./guide/getting-started.md)
- [Déplacer un héros](./guide/move-a-hero.md)
- [Plus de mouvements](./guide/more-moves.md) : double saut, glissade sur un mur, ruée, échelle
- [Ennemis et pièces](./guide/enemies-and-coins.md)
- [Faire un niveau](./guide/make-a-level.md)
- [Plusieurs niveaux](./guide/many-levels.md)
- [Dessiner des niveaux avec LDtk](./guide/draw-levels-with-ldtk.md)
- [Acteurs prêts](./guide/ready-actors.md)
- [Mettez vos images](./guide/give-it-your-art.md)
- [Utilisez les vôtres](./guide/use-your-own.md) : touches, sons, caméra, héros, format des niveaux, et comment quitter le kit
- [Erreurs](./api/errors.md)
