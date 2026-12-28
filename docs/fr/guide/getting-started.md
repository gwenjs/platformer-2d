# Démarrage

## Installer

Le kit n'est pas encore publié : cette commande marche à partir de la première version.

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d
```

Le kit est une bibliothèque : il n'a pas de ligne à lui dans `gwen.config.ts`. Listez la physique.

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

export default defineConfig({
  modules: [physics2d()],
});
```

## Les parties

Prenez les parties que vous voulez. Une partie que vous n'importez pas n'est pas dans votre jeu.

| Import | Ce qu'il contient | Demande |
|---|---|---|
| `@gwenjs/platformer-2d` | Les règles : [groupes](#groupes) | `@gwenjs/physics2d` |

Les règles ne dessinent rien, ne lisent aucune touche et ne jouent aucun son : vous choisissez les paquets qui le font.

## Groupes

`Groups` dit ce qui touche quoi. Donnez un de ses groupes à chaque collider.

| Groupe | Pour | Touche |
|---|---|---|
| `hero` | Le héros | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | Un ennemi | `hero`, `ground`, `prop` |
| `ground` | Le sol, un mur, une plateforme | `hero`, `enemy`, `prop` |
| `pickup` | Une pièce, une clé | `hero` |
| `prop` | Un objet ordinaire de votre jeu | `hero`, `enemy`, `ground`, `prop` |

Une caisse repose sur le sol, et le héros tient debout dessus :

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

Un monde a une seule table de groupes. Avec le kit, prenez `Groups` pour chaque collider du jeu, et pas une table à vous à côté.
