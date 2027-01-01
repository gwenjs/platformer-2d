# Utilisez les vôtres

Le kit porte les règles du genre. Les touches, les sons, la caméra, le héros et le format des niveaux sont à vous. Voici la scène d'un jeu qui les apporte tous :

<<< ../../../fixtures/own-parts/src/scenes/Level.ts

Chaque partie est un des fichiers ci-dessous. Les tests du kit jouent ce jeu, une fois avec ses propres parties et une fois avec les plugins de GWEN : le reste du jeu est le même. `Crate` et `useExit` sont propres à ce jeu : une caisse où sauter, et la touche qui quitte le niveau.

## Les touches

`intent` est une fonction qui dit ce qui fait bouger le héros, lue une fois par pas. Le kit ne demande aucun paquet :

::: code-group

<<< ../../../fixtures/own-parts/src/parts/keys.ts [Les vôtres]

<<< ../../../fixtures/own-parts/gwen.config.ts [Les vôtres : gwen.config.ts]

<<< ../../../fixtures/own-parts/plugins/src/parts/keys.ts [@gwenjs/input]

<<< ../../../fixtures/own-parts/plugins/gwen.config.ts [@gwenjs/input : gwen.config.ts]

:::

Pour vos propres touches, écrivez `input: false` dans la ligne du kit : vous n'installez pas `@gwenjs/input`. Le héros prêt et `@gwenjs/platformer-2d/controls` lisent ce paquet : un tel jeu n'importe ni l'un ni l'autre. Les champs sont dans [Déplacer un héros](./move-a-hero.md#vos-propres-touches-ou-aucun-joueur). Une IA ou un enregistrement est la même fonction : avec un enregistrement, le jeu se joue seul.

## Les sons

Les règles ne jouent aucun son. Elles envoient des [événements](./getting-started.md#evenements), et `usePlatformerSounds` joue un son pour chacun. Appelez-la dans votre scène :

::: code-group

<<< ../../../fixtures/own-parts/src/parts/sounds.ts [Howler]

<<< ../../../fixtures/own-parts/plugins/src/parts/sounds.ts [@gwenjs/audio]

:::

Elle prend tout ce qui a un `play()` : `Playable` est son type. `new Audio("/jump.wav")` du navigateur en est donc un aussi, sans aucun paquet, comme un objet à vous. Pour Howler, installez `howler` et `@types/howler`. `@gwenjs/audio` a besoin de `audio()` dans les `modules` de `gwen.config.ts`, et de `assets()` de `@gwenjs/assets` pour charger les fichiers comme ici.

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
- Pour un son qui dépend de ce qui s'est passé, comme un double saut, écoutez son [événement](./getting-started.md#evenements) avec `useHook` : `platformer:jump` dit `"ground"` ou `"air"`.

## La caméra

Le kit n'a pas de caméra. Le niveau donne `hero`, `cameraBounds` et [`bounds`](./make-a-level.md#suivre-le-heros-avec-une-camera), et une caméra n'a besoin de rien d'autre :

::: code-group

<<< ../../../fixtures/own-parts/src/parts/camera.ts [Les vôtres]

<<< ../../../fixtures/own-parts/plugins/src/parts/camera.ts [@gwenjs/camera2d]

:::

La vôtre écrit où elle est dans `cameraManager` : tous les renderers de GWEN le lisent là. GWEN ajoute ce service à tous les jeux, sans paquet pour la caméra.

[`platformer()`](./getting-started.md#en-une-ligne) apporte `@gwenjs/camera2d`. Pour votre propre caméra, écrivez `camera: false` dans ses `modules`, comme dans la config [plus haut](#les-touches) : vous n'installez pas le paquet.

## Le héros

Le héros prêt est un acteur de quelques lignes. Le vôtre prend sa place dans `usePlatformerLevel` :

<<< ../../../fixtures/own-parts/src/actors/Hero.ts

Pour partir de celui du kit, lancez `gwen eject @gwenjs/platformer-2d Hero`. Il copie le héros prêt dans `src/actors/Hero.ts`, et montre l'import à changer dans votre scène. La copie est à vous, sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) : utilisez-la pour tout, sans condition. Le reste du jeu reste sur le kit, qui est sous MPL-2.0. La commande marche pour chaque [acteur prêt](./ready-actors.md), et demande `@gwenjs/cli`.

`useActorLook` garde l'image que la scène donne à `usePlatformerLooks` sous le nom `hero`. Ce jeu n'en donne pas : son héros est donc une boîte de cette couleur. Un autre nom que ceux des acteurs prêts est une erreur de type : voyez [Votre propre acteur, avec ces looks](./give-it-your-art.md#votre-propre-acteur-avec-ces-looks).

Un collider dans `Groups.hero` est tout ce que demandent les pièces et les portes. Pour tuer un ennemi ou être blessé par lui, votre héros appelle aussi `useStomper` : voyez [Ennemis](./enemies-and-coins.md#ennemis). Voyez [Déplacer un héros](./move-a-hero.md) pour le mouvement et [Votre propre héros](./give-it-your-art.md#votre-propre-heros) pour son dessin.

## Le format des niveaux

Un niveau est fait de [simples données](./make-a-level.md). Quelques lignes de votre jeu le font donc à partir de n'importe quel format : un texte, le fichier d'un éditeur, ou un niveau tiré au hasard.

<<< ../../../fixtures/own-parts/src/level.ts

Terminez par `satisfies PlatformerLevel`, et ne lui donnez pas le type `PlatformerLevel` : TypeScript demande alors les acteurs de ce niveau seulement, et pas tous. Le build ne lit pas un niveau fait par du code : dev [le contrôle](./make-a-level.md#quand-un-niveau-est-faux).

Pour les fichiers de LDtk, le kit a un [module pour le build](./draw-levels-with-ldtk.md).

## Quitter le kit

Un jeu devenu trop grand pour le kit le quitte en quatre pas. Après chacun, il marche encore, et vous pouvez vous arrêter là. Le jeu part du héros prêt, de `Block` et de `usePlatformerLevel`.

### 1. Un réglage

Changez d'abord les nombres : souvent, cela suffit.

<<< ../../../fixtures/leave/steps/1-setting/src/scenes/Level.ts

### 2. Votre héros

Écrivez votre héros avec le mouvement du kit, et importez-le dans la scène à la place du héros prêt :

<<< ../../../fixtures/leave/steps/2-hero/src/actors/Hero.ts

### 3. Votre scène

Créez les acteurs vous-même, sans `usePlatformerLevel`. Le kit donne le mouvement et ses touches, et rien d'autre :

::: code-group

<<< ../../../fixtures/leave/steps/3-scene/src/scenes/Level.ts [Level.ts]

<<< ../../../fixtures/leave/steps/3-scene/src/actors/Block.ts [Block.ts]

<<< ../../../fixtures/leave/steps/3-scene/src/actors/Hero.ts [Hero.ts]

:::

### 4. Sans le kit

Écrivez le mouvement sur le contrôleur de personnage de `@gwenjs/physics2d`, et nommez vos propres actions. Retirez ensuite `@gwenjs/platformer-2d` de `package.json` :

::: code-group

<<< ../../../fixtures/leave/steps/4-no-kit/src/actors/Hero.ts [Hero.ts]

<<< ../../../fixtures/leave/steps/4-no-kit/src/controls.ts [controls.ts]

<<< ../../../fixtures/leave/steps/4-no-kit/gwen.config.ts [gwen.config.ts]

:::

C'est ici que vous réécrivez ce que faisait le kit : le saut un peu après un bord ou un peu avant le sol, le saut court, les plafonds.
