# Erreurs

Le kit lance une `GwenError` avec un code. Les autres erreurs viennent des paquets qu'il utilise, comme `GwenContextError` quand vous appelez `usePlatformerLevel` hors d'une scène.

## Codes

### PLATFORMER:LEVEL_INVALID {#platformer-level-invalid}

`usePlatformerLevel`, `platformerLevel` ou `useWorldLevel` a reçu un niveau avec une erreur. Le build s'arrête, avec le fichier et la ligne, quand il [peut lire le niveau](../guide/make-a-level.md#quand-un-niveau-est-faux). En dev, rien du niveau n'est créé. Un jeu livré ne relit pas ses niveaux.

L'erreur donne les dix premières fautes. Chaque ligne a le chemin de la valeur, puis la correction. `level.blocks.2.h` est la hauteur du troisième bloc : les listes commencent à 0.

```txt
[usePlatformerLevel()] The level cannot start:
- level.blocks.2.h is 0. Give a finite number above 0.
- level.enemis is not known. Did you mean enemies?
```

| Faute | Correction |
|---|---|
| Une clé inconnue | Prenez la clé que l'erreur donne. Dans un fichier TypeScript, `platformerLevel({ … })` la montre pendant la frappe. `places` et `fall` sont pour `useWorldLevel` seulement |
| Une place, une vitesse ou un réglage qui n'est pas un nombre fini | Donnez un nombre. `at` et chaque pièce sont `[x, y]` |
| Une largeur ou une hauteur de 0 ou moins | Donnez un nombre fini au-dessus de 0 |
| `from` qui n'est pas plus petit que `to` | Échangez-les. Pour partir dans l'autre sens, donnez une `speed` sous 0 |
| Le héros ou un point de retour dans un bloc | Déplacez `hero.at`, ou la place que l'erreur nomme, vers le haut, de ce que dit l'erreur : +y est vers le bas. Le kit lit le centre du héros, car sa taille est celle de votre acteur |
| Un héros, ou une liste, sans acteur pour le jouer | Donnez l'acteur dans le second argument de `usePlatformerLevel` |
| Une `gravity` que rien ne donne aux caisses | Donnez aussi `gravity: useGravity` à cet endroit, ou écrivez la gravité dans `hero` : voir [Sa gravité](../guide/make-a-level.md#sa-gravite) |

Les quatre dernières sont lues quand toutes les valeurs sont justes. Les deux dernières le sont en dev seulement : le build ne connaît pas vos acteurs.

### PLATFORMER:HERO_NOT_READY {#platformer-hero-not-ready}

Le jeu a lu `hero.entityId`, dans ce que renvoie `usePlatformerLevel`, avant la création du héros. Le héros est créé quand la scène commence, pas dans la factory de la scène.

Lisez-le dans un `onEnter` écrit après l'appel : `onEnter(() => camera.follow(hero.entityId))`.

### PLATFORMER:WORLD_INVALID {#platformer-world-invalid}

`defineWorld` a reçu un monde avec une erreur. TypeScript en montre la plupart pendant la frappe : cette erreur est là pour un monde qui vient d'un fichier JSON. En dev seulement : un jeu livré ne relit pas son monde.

L'erreur donne les dix premières fautes, chacune avec son chemin et sa correction. GWEN les montre aussi sur la page du jeu, jusqu'à votre prochain enregistrement correct, ou jusqu'à ce que vous les fermiez.

```txt
[defineWorld()] The world cannot start:
- world.doors.0.to is "forst". Did you mean forest?
- world.doors.1.place is "gate". The places of cave are: none.
```

| Faute | Correction |
|---|---|
| Une clé inconnue, ou une valeur d'un autre type | Prenez ce que l'erreur donne |
| Un `start`, un `from`, un `to` ou une clé de `scenes` qui n'est pas un niveau | Prenez un nom de `levels`. Un `start` ou un `to` ne peut pas être un niveau qui vaut `undefined` dans ce build |
| Une `place` que le niveau de `to` n'a pas | Prenez un nom de ses `places`, ou retirez `place` : le héros arrive à son départ |

Les noms sont lus quand toutes les valeurs sont justes. Le reste d'un niveau est lu quand il est joué : voir [`PLATFORMER:LEVEL_INVALID`](#platformer-level-invalid).

### PLATFORMER:WORLD_MOVE {#platformer-world-move}

Une scène qui appelle `useWorldLevel` ne peut pas jouer ce qui lui est demandé. Quand le jeu change de niveau, il reste sur le niveau où il était.

| Message | Correction |
|---|---|
| La scène ne donne pas son `self` | Écrivez `defineScene("Level", (self) => {`, puis `useWorldLevel(world, self, …)` |
| Le niveau est pour une autre scène | Passez par une porte du monde, ou allez à la scène que l'erreur nomme |
| Le niveau n'a pas de place de ce nom | Donnez-la dans ses `places`, ou enlevez `place` : le héros est alors à son départ |
| Le monde n'a pas de niveau de ce nom | Donnez-le dans `levels`, ou changez le nom dans `start` ou dans le `to` d'une porte |
| Aucun niveau du monde n'est pour cette scène | Dans `defineWorld`, écrivez `scene` pour tous les niveaux, ou `scenes` pour un seul |

### PLATFORMER:LDTK_INVALID {#platformer-ldtk-invalid}

Un projet de l'éditeur LDtk ne peut pas devenir des niveaux. L'erreur arrive quand le jeu est construit, ou sur la page quand vous enregistrez dans LDtk : un jeu livré ne lit jamais le projet.

L'erreur donne les dix premières fautes, chacune avec sa correction, et son niveau, son entité et son champ quand il y en a. Les deux nombres sont la position que LDtk affiche, en pixels.

```txt
[ldtk()] world.ldtk cannot be read:
- Cave, Mob at [328, 160], field "speed": it is not there. Add it in LDtk, of type Int or Float, or name another one: speed: "…".
```

| Faute | Correction |
|---|---|
| Un nom de la configuration qu'aucun projet n'a | Prenez-en un que l'erreur donne |
| Une entité dont la configuration ne parle pas | Dites ce qu'elle est, ou donnez `false` pour la laisser de côté |
| Un champ absent, vide, ou d'un autre type | Changez-le dans LDtk, ou nommez un autre champ dans la configuration |
| Un chemin qui ne va nulle part, ou qui tourne | Dessinez ses points sur la ligne ou sur la colonne de l'entité, dans une autre case |
| Ni héros ni place, deux héros, ou deux places du même nom | Gardez un héros, et donnez son nom à chaque place |
| Un format inconnu | Avant 1.0, enregistrez le projet dans un LDtk plus récent. Après le dernier que l'erreur donne, demandez-le |
