# Errors

The kit throws a `GwenError` with a code. Other errors come from the packages it uses, such as `GwenContextError` when you call `usePlatformerLevel` outside a scene.

## Codes

### PLATFORMER:LEVEL_INVALID {#platformer-level-invalid}

`usePlatformerLevel`, `platformerLevel` or `useWorldLevel` got a level with a mistake. The build stops, with the file and the line, when it [can read the level](../guide/make-a-level.md#when-a-level-is-wrong). In dev, nothing of the level is made. A shipped game does not read its levels again.

The error gives the first ten mistakes. Each line has the path of the value, then the fix. `level.blocks.2.h` is the height of the third block: lists begin at 0.

```txt
[usePlatformerLevel()] The level cannot start:
- level.blocks.2.h is 0. Give a finite number above 0.
- level.enemis is not known. Did you mean enemies?
```

| Mistake | Fix |
|---|---|
| A key that is not known | Take the key that the error gives. In a TypeScript file, `platformerLevel({ … })` shows it as you type. `places` and `fall` are for `useWorldLevel` only |
| A place, a speed or a setting that is not a finite number | Give a number. `at` and each coin are `[x, y]` |
| A width or a height that is 0 or less | Give a finite number above 0 |
| `from` that is not less than `to` | Swap them. To start the other way, give a `speed` below 0 |
| The hero or a respawn point inside a block | Move `hero.at`, or the place that the error names, up, by what the error says: +y is down. The kit reads the centre of the hero, because its size is the one of your actor |
| A hero, or a list, with no actor to play it | Give the actor in the second argument of `usePlatformerLevel` |
| A `gravity` that nothing gives to the crates | Give `gravity: useGravity` there too, or write the gravity in `hero`: see [Its gravity](../guide/make-a-level.md#its-gravity) |

The last four are read once every value is right. The last two are in dev only: the build does not know your actors.

### PLATFORMER:HERO_NOT_READY {#platformer-hero-not-ready}

The game read `hero.entityId`, of what `usePlatformerLevel` returns, before the hero was made. The hero is made when the scene starts, not in the factory of the scene.

Read it in an `onEnter` written after the call: `onEnter(() => camera.follow(hero.entityId))`.

### PLATFORMER:WORLD_INVALID {#platformer-world-invalid}

`defineWorld` got a world with a mistake. TypeScript shows most of them as you type: this error is for a world that comes from a JSON file. Dev only: a shipped game does not read its world again.

The error gives the first ten mistakes, each with its path and its fix. GWEN shows them on the page of the game too, until your next good save, or until you close them.

```txt
[defineWorld()] The world cannot start:
- world.doors.0.to is "forst". Did you mean forest?
- world.doors.1.place is "gate". The places of cave are: none.
```

| Mistake | Fix |
|---|---|
| A key that is not known, or a value of another type | Take what the error gives |
| A `start`, a `from`, a `to` or a key of `scenes` that is not a level | Take a name of `levels`. A `start` or a `to` cannot be a level that is `undefined` in this build |
| A `place` that the level of `to` does not have | Take a name of its `places`, or leave `place` out: the hero arrives at its start |

The names are read once every value is right. The rest of a level is read when it is played: see [`PLATFORMER:LEVEL_INVALID`](#platformer-level-invalid).

### PLATFORMER:WORLD_MOVE {#platformer-world-move}

A scene that calls `useWorldLevel` cannot play what it was asked for. When the game changes level, it stays on the level it was on.

| Message | Fix |
|---|---|
| The scene does not give its `self` | Write `defineScene("Level", (self) => {`, then `useWorldLevel(world, self, …)` |
| The level is for another scene | Go through a door of the world, or move to the scene that the error names |
| The level has no place of this name | Give it in its `places`, or leave `place` out: the hero is then at its start |
| The world has no level of this name | Give it in `levels`, or change the name in `start` or in the `to` of a door |
| No level of the world is for this scene | In `defineWorld`, write `scene` for all the levels, or `scenes` for one |

### PLATFORMER:LDTK_INVALID {#platformer-ldtk-invalid}

A project of the editor LDtk cannot be made into levels. The error comes when the game is built, or on the page when you save in LDtk: a shipped game never reads the project.

The error gives the first ten mistakes, each with its fix, and its level, entity and field when there is one. The two numbers are the place that LDtk shows, in pixels.

```txt
[ldtk()] world.ldtk cannot be read:
- Cave, Mob at [328, 160], field "speed": it is not there. Add it in LDtk, of type Int or Float, or name another one: speed: "…".
```

| Mistake | Fix |
|---|---|
| A name of the config that no project has | Take one that the error gives |
| An entity that the config does not say | Say what it is, or give `false` to leave it out |
| A field that is not there, is empty, or has another type | Change it in LDtk, or name another field in the config |
| A path that goes nowhere, or turns | Draw its points in the row or in the column of the entity, in another cell |
| No hero and no place, two heroes, or two places of the same name | Keep one hero, and give each place its name |
| A format that is not known | Before 1.0, save the project in a newer LDtk. After the last one of the error, ask for it |
