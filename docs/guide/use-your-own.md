# Use your own

The kit holds the rules of the genre. The keys, the sounds, the camera, the hero and the format of the levels are yours to choose. This scene is the one of a game that brings all of them:

<<< ../../fixtures/own-parts/src/scenes/Level.ts

Each part is one file below. The game is played by the tests of the kit, once with its own parts and once with the plugins of GWEN: the rest of the game is the same. `Crate` and `useExit` belong to this game only: a box to jump on, and the key that leaves the level.

## Keys

`intent` is a function that says what moves the hero, read once for each step. The kit asks for no package:

::: code-group

<<< ../../fixtures/own-parts/src/parts/keys.ts [Your own]

<<< ../../fixtures/own-parts/gwen.config.ts [Your own: gwen.config.ts]

<<< ../../fixtures/own-parts/plugins/src/parts/keys.ts [@gwenjs/input]

<<< ../../fixtures/own-parts/plugins/gwen.config.ts [@gwenjs/input: gwen.config.ts]

:::

For your own keys, write `input: false` in the line of the kit: you do not install `@gwenjs/input`. The ready hero and `@gwenjs/platformer-2d/controls` read this package: such a game imports neither. The fields are in [Move a hero](./move-a-hero.md#your-own-keys-or-no-player-at-all). An AI or a replay is the same function: with a tape, the game plays alone.

## Sounds

The rules play no sound. They send [events](./getting-started.md#events), and `usePlatformerSounds` plays a sound for each one. Call it in your scene:

::: code-group

<<< ../../fixtures/own-parts/src/parts/sounds.ts [Howler]

<<< ../../fixtures/own-parts/plugins/src/parts/sounds.ts [@gwenjs/audio]

:::

It takes anything with a `play()`: `Playable` is its type. So `new Audio("/jump.wav")` of the browser is one too, with no package, and so is an object of your own. For Howler, install `howler` and `@types/howler`. `@gwenjs/audio` needs `audio()` in the `modules` of `gwen.config.ts`, and `assets()` of `@gwenjs/assets` to load the files as here.

`PlatformerSounds` is the type of its options. Leave out what makes no sound:

| Option | When it plays |
|---|---|
| `jump` | The hero jumps, from the ground or in the air |
| `land` | The hero touches the ground again |
| `stomp` | The hero lands on an enemy |
| `hurt` | An enemy hurts the hero |
| `coin` | The hero takes a coin |
| `fall` | The hero fell out of its level |
| `respawnPoint` | The hero touches a respawn point |
| `respawn` | The hero is back there, or at its start |
| `door` | The hero goes through a [door](./many-levels.md) |

- The sounds end with the scene: the next one says its own. A sound that already plays goes on, unless its package stops it. A `useSound` of `@gwenjs/audio` made in a scene stops with this scene: a door that changes scene cuts its own sound.
- A hero that starts above the ground lands: `land` plays at the start of the level.
- A browser plays nothing before the player presses a key or clicks. The `Audio` of the browser says so in the console, and the game goes on.
- One `Audio` plays one sound at a time: a coin taken while the sound of the last one still plays is not heard. A package for sounds does not have this limit.
- For a sound that depends on what happened, such as a double jump, listen to its [event](./getting-started.md#events) with `useHook`: `platformer:jump` says `"ground"` or `"air"`.

## Camera

The kit has no camera. The level gives `hero`, `cameraBounds` and [`bounds`](./make-a-level.md#follow-the-hero-with-a-camera), and a camera needs no more:

::: code-group

<<< ../../fixtures/own-parts/src/parts/camera.ts [Your own]

<<< ../../fixtures/own-parts/plugins/src/parts/camera.ts [@gwenjs/camera2d]

:::

Your own writes where it is in `cameraManager`: every renderer of GWEN reads it there. GWEN adds this service to every game, with no package for the camera.

[`platformer()`](./getting-started.md#in-one-line) brings `@gwenjs/camera2d`. For your own camera, write `camera: false` in its `modules`, as in the config [above](#keys): you do not install the package.

## Hero

The ready hero is an actor of a few lines. Yours takes its place in `usePlatformerLevel`:

<<< ../../fixtures/own-parts/src/actors/Hero.ts

To start from the ready one, run `gwen eject @gwenjs/platformer-2d Hero`. It copies the ready hero into `src/actors/Hero.ts`, and shows the import to change in your scene. The copy is yours, under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): use it for anything, with no condition. The rest of the game stays on the kit, which is under MPL-2.0. The command works for each [ready actor](./ready-actors.md), and needs `@gwenjs/cli`.

`useActorLook` keeps the picture that the scene gives to `usePlatformerLooks` under the name `hero`. This game gives none, so its hero is a box of this colour. Another name than the ones of the ready actors is a type error: see [Your own actor, with these looks](./give-it-your-art.md#your-own-actor-with-these-looks).

A collider in `Groups.hero` is all that the coins and the doors ask for. To kill an enemy or be hurt by it, your hero also calls `useStomper`: see [Enemies](./enemies-and-coins.md#enemies). See [Move a hero](./move-a-hero.md) for the movement and [Your own hero](./give-it-your-art.md#your-own-hero) for its look.

## Level format

A level is [plain data](./make-a-level.md). So a few lines of your game make it from any format: a text, the file of an editor, or a level made by chance.

<<< ../../fixtures/own-parts/src/level.ts

End it with `satisfies PlatformerLevel`, and do not give it the type `PlatformerLevel`: TypeScript then asks for the actors of this level only, and not for all of them. The build does not read a level that code makes: dev [checks it](./make-a-level.md#when-a-level-is-wrong).

For the files of LDtk, the kit has a [module for the build](./draw-levels-with-ldtk.md).

## Leave the kit

A game that outgrows the kit leaves it in four steps. After each one it still runs, and you can stop there. The game starts with the ready hero, `Block` and `usePlatformerLevel`.

### 1. A setting

Change the numbers first: they are often all you need.

<<< ../../fixtures/leave/steps/1-setting/src/scenes/Level.ts

### 2. Your hero

Write your hero with the movement of the kit, and import it in the scene in place of the ready one:

<<< ../../fixtures/leave/steps/2-hero/src/actors/Hero.ts

### 3. Your scene

Make the actors yourself, with no `usePlatformerLevel`. The kit gives the movement and its keys, and nothing else:

::: code-group

<<< ../../fixtures/leave/steps/3-scene/src/scenes/Level.ts [Level.ts]

<<< ../../fixtures/leave/steps/3-scene/src/actors/Block.ts [Block.ts]

<<< ../../fixtures/leave/steps/3-scene/src/actors/Hero.ts [Hero.ts]

:::

### 4. No kit

Write the movement on the character controller of `@gwenjs/physics2d`, and name your own actions. Then remove `@gwenjs/platformer-2d` from `package.json`:

::: code-group

<<< ../../fixtures/leave/steps/4-no-kit/src/actors/Hero.ts [Hero.ts]

<<< ../../fixtures/leave/steps/4-no-kit/src/controls.ts [controls.ts]

<<< ../../fixtures/leave/steps/4-no-kit/gwen.config.ts [gwen.config.ts]

:::

This is where you write again what the kit did: the jump a little after an edge or a little before the ground, the short jump, the ceilings.
