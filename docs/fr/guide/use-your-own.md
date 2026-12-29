# Utilisez les vôtres

Les règles du kit ne jouent aucun son. Elles envoient des [événements](./getting-started.md#evenements), et votre jeu choisit le paquet qui répond.

## Sons

`usePlatformerSounds` joue un son pour chaque chose qui arrive. Appelez-la dans votre scène :

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel, usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";

// Les fichiers sont dans `public/`.
const jump = new Audio("/jump.wav");
const coin = new Audio("/coin.wav");

export const Level = defineScene("Level", () => {
  usePlatformerSounds({ jump, coin });
  usePlatformerLevel(cave, { hero: Hero, block: Block, coin: Coin });
});
```

Elle prend tout ce qui a un `play()` : `Playable` est son type. L'`Audio` du navigateur en est un, et n'a besoin d'aucun paquet. C'est aussi le cas d'un son de `@gwenjs/audio`, d'un `Howl` de Howler, et d'un objet à vous.

`PlatformerSounds` est le type de ses options. Laissez de côté ce qui ne fait pas de bruit :

| Option | Quand elle joue |
|---|---|
| `jump` | Le héros saute, du sol ou en l'air |
| `land` | Le héros touche à nouveau le sol |
| `stomp` | Le héros se pose sur un ennemi |
| `hurt` | Un ennemi blesse le héros |
| `coin` | Le héros prend une pièce |
| `fall` | Le héros est tombé hors de son niveau |
| `respawnPoint` | Le héros touche un point de retour |
| `respawn` | Le héros y est revenu, ou est revenu à son départ |
| `door` | Le héros passe une [porte](./many-levels.md) |

- Les sons s'arrêtent avec la scène : la suivante dit les siens. Un son déjà lancé continue, sauf si son paquet l'arrête. Un `useSound` de `@gwenjs/audio` créé dans une scène s'arrête avec elle : une porte qui change de scène coupe son propre son.
- Un héros qui commence au-dessus du sol se pose : `land` joue au début du niveau.
- Un navigateur ne joue rien avant que le joueur appuie sur une touche ou clique. L'`Audio` du navigateur le dit dans la console, et le jeu continue.
- Un `Audio` joue un son à la fois : on n'entend pas une pièce prise pendant que le son de la précédente joue encore. Un paquet de sons n'a pas cette limite.
- Pour un son qui dépend de ce qui s'est passé, comme un double saut, écoutez l'événement : `useHook("platformer:jump", (_hero, kind) => { if (kind === "air") flap.play(); })`.
