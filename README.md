# @gwenjs/platformer-2d

2D platformer kit for GWEN: the rules of the genre, on `@gwenjs/physics2d`. Not published yet.

The main entry holds rules only: no renderer, no input and no sound. The [ready actors](#ready-actors) draw.

## In one line

```sh
pnpm add @gwenjs/platformer-2d @gwenjs/physics2d @gwenjs/camera2d @gwenjs/input @gwenjs/renderer-html
```

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
```

`@gwenjs/platformer-2d/module` brings `physics2d`, `camera`, `input` and `renderer`. `PlatformerOptions` are its options: the settings of the heroes, and `controls`. See [Getting started](docs/guide/getting-started.md#in-one-line).

## Groups

`Groups` says what touches what. Give a collider one of its groups: `hero`, `enemy`, `ground`, `pickup`, `prop` or `ladder`. Use `prop` for the ordinary objects of your game, such as a crate.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";

export const Crate = defineActor("crate", () => {
  useDynamicBody();
  useBoxCollider({ w: 40, h: 40, group: Groups.prop });
});
```

| Group | Touches |
|---|---|
| `hero` | `enemy`, `ground`, `pickup`, `prop` |
| `enemy` | `hero`, `ground`, `prop` |
| `ground` | `hero`, `enemy`, `prop` |
| `pickup` | `hero` |
| `prop` | `hero`, `enemy`, `ground`, `prop` |
| `ladder` | Nothing |

## Events

The parts of the kit speak through events. `PlatformerHooks` declares them, and your game listens with `useHook`, for a sound, a score or an effect. Each argument has its type, with no cast: `hero`, `enemy`, `coin` and `point` are the ids of entities. TypeScript knows these events once one file of the game imports `@gwenjs/platformer-2d`. The event of a door is in `WorldHooks`: see [Many levels](#many-levels).

| Event | Arguments | When |
|---|---|---|
| `platformer:jump` | `hero`, `"ground"` or `"air"` | The hero jumps |
| `platformer:land` | `hero` | The hero touches the ground again |
| `platformer:stomp` | `enemy`, `hero` | The hero lands on an enemy |
| `platformer:hurt` | `hero`, `enemy` | An enemy hurts the hero |
| `platformer:coin` | `coin`, `hero` | The hero takes a coin |
| `platformer:respawn-point` | `point`, `hero` | The hero touches a respawn point |
| `platformer:fall` | `hero` | The hero fell out of its level |
| `platformer:respawn` | `hero` | The hero is back there, or at its start |
| `platformer:reload` | `hero` | In dev only: you [saved the level](docs/guide/make-a-level.md#save-while-the-game-runs), and it is made again |

```ts
import { useHook } from "@gwenjs/core";
import { defineSystem } from "@gwenjs/core/system";

export const CoinCounter = defineSystem("coin-counter", () => {
  let coins = 0;
  useHook("platformer:coin", (_coin, hero) => {
    coins += 1;
    console.log(`${hero} has ${coins} coins`);
  });
});
```

## Sounds

`usePlatformerSounds` plays a sound at each event, for the life of the scene. `PlatformerSounds` names them. It takes anything with a `play()`, a `Playable`: a sound of `@gwenjs/audio`, a `Howl`, or the `Audio` of the browser.

```ts
usePlatformerSounds({ jump: new Audio("/jump.wav"), coin: new Audio("/coin.wav") });
```

See [Use your own](docs/guide/use-your-own.md#sounds).

## Controls

`@gwenjs/platformer-2d/controls` holds the keys of the hero, and needs `@gwenjs/input`. With the line of the kit, write the keys there: `platformer({ controls: { left: "KeyA" } })`. Without it, `createPlatformerContext` makes the input context `platformer:controls` from `PlatformerControls`: the keys `left`, `right`, `up`, `down` and `jump`. It feeds three actions: `Move`, `Jump`, and `Climb` for a ladder.

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import { Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";

export default defineConfig({
  modules: [
    physics2d(),
    input({
      contexts: {
        "platformer:controls": createPlatformerContext({
          left: Keys.A,
          right: Keys.D,
          up: Keys.W,
          down: Keys.S,
          jump: [Keys.Space, Keys.W],
        }),
      },
    }),
  ],
});
```

A game that reads its own keys does not import this entry, and does not install `@gwenjs/input`. In the line of the kit, it writes `platformer({ modules: { input: false } })`.

## Move a hero

`usePlatformerMovement` makes an actor run and jump, on the character controller of `@gwenjs/physics2d`. `PlatformerMovementOptions` are its options, `PlatformerMovement` is what it gives. The one option it wants is `intent`: what moves the hero. `usePlayerIntent` of `@gwenjs/platformer-2d/controls` reads the keys of the kit; an AI or your own keys are a function too. The line of the kit gives the settings of all the heroes of a game, `platformer({ gravity: 900 })`, and `PlatformerPlugin` does it in a game without this line.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";

export const Hero = defineActor("hero", () => {
  usePlatformerMovement({ intent: usePlayerIntent(), run: 300 });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
});
```

A game adds its own moves with `launch`, `airJump` and `takeOver`: a spring, a double jump, a dash. A `PlatformerRule` gets the `PlatformerStep` and answers `true` when it takes it. The docs have the three.

## Ready moves

`useDoubleJump`, `useWallSlide`, `useDash` and `useLadder` are one line each, after `usePlatformerMovement`. The order of the calls changes nothing, and a move that is not imported adds nothing to the game. Each one gives its settings, `DoubleJumpSettings`, `WallSlideSettings`, `DashSettings` or `LadderSettings`, to change while the game runs. The last three give a `PlatformerMove`: it says when it is `active` too. A dash wants its button: `pressed`, in `DashOptions`. Here `Dash` is an action of your game: see "Dash" in `docs/guide/more-moves.md`. A ladder is a collider in `Groups.ladder`.

```ts
const movement = usePlatformerMovement({ intent: usePlayerIntent() });
const input = usePlayer(); // from "@gwenjs/input"
useDoubleJump(movement);
useWallSlide(movement, { speed: 60 });
useDash(movement, { pressed: () => input.action(Dash).isJustTriggered });
useLadder(movement);
```

## Enemies and coins

`useStomper(movement)` lets the hero bounce on an enemy and be hurt by any other touch. `StomperOptions` has the bounce and what a hurt does. `useStompable()` is for the enemy: a collider in `Groups.enemy` and this line are enough for an enemy of your own game.

```ts
import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePatrol, useStompable } from "@gwenjs/platformer-2d";

export const Slime = defineActor("slime", () => {
  usePatrol({ from: 100, to: 400, speed: 80 });
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
});
```

`usePatrol` goes back and forth between two places, for an enemy or for a platform that carries the hero. `PatrolOptions` are its options.

`useCoin({ w: 30, h: 30 })` makes a coin of an actor: a hero takes it once, and nothing else does. `CoinOptions` has `onTake`, for a key or a heart.

`useScore()` counts the points of a scene from the events, with no physics. `ScoreOptions` says what a coin and an enemy are worth, and the store `Score` holds the points. `ScoreText`, of `@gwenjs/platformer-2d/hud`, shows them on the screen: give it as the `score` of a level.

## A level

`PlatformerLevel` is the type of a level: plain data, a JSON file too. Write it in `platformerLevel({ … })`: a mistake then [stops the build](docs/guide/make-a-level.md#when-a-level-is-wrong). `usePlatformerLevel` puts it in your scene, with the actors that you give it (`PlatformerActors`). They get props: `HeroProps`, `BlockProps`, `PlatformProps`, `EnemyProps` or `RespawnPointProps`. It returns the hero, the `bounds` of the level, and its `cameraBounds` for a camera (`PlacedLevel`).

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "../actors/Block";
import { Hero } from "../actors/Hero";
import cave from "../levels/cave.json";

export const Level = defineScene("Level", () => {
  usePlatformerLevel(cave, { hero: Hero, block: Block });
});
```

After a hurt, `movement.respawn()` puts the hero back at the last of the `respawns` of the level that it touched, or at its start. `useRespawnPoint` makes such a point of your own actor. `useFallLimit` brings back a hero that falls out of its level: a world has it from the start.

## Many levels

`defineWorld`, of `@gwenjs/platformer-2d/world`, makes a `World`: your levels, and the doors between them. A `WorldLevel` is a level with `places`, and a `WorldDoor` leads to one. Write each one in `platformerLevel({ … })`: a wrong name is then a type error. `useWorldLevel` plays the levels in one scene, with the `WorldActors`. It returns a `PlayedLevel` too: the name of the level, and `restart`. `Progress` holds what stays from one level to the other: the points and the coins taken.

```ts
export const world = defineWorld({
  start: "cave",
  levels: { cave, forest },
  doors: [{ from: "cave", at: [600, 270], to: "forest", place: "gate" }],
});
```

With no world, `useDoor` makes a door of an actor: it emits `platformer:door` when a hero goes through. `DoorOptions` has the size of the door, and `when` for one that wants a key. `WorldHooks` declares the event, and `DoorProps` is what the ready `Door` gets. A game with one level carries none of it.

```ts
useHook("platformer:door", () => void scenes.replace("Forest")); // from "@gwenjs/core"
```

## Levels drawn in LDtk

`ldtk`, of `@gwenjs/platformer-2d/ldtk`, goes in the `modules` of `gwen.config.ts`. A project of the editor LDtk is then a file that the game imports, and each `LdtkLevel` in it is typed. `LdtkOptions` says what each `LdtkEntity` of the project is, and TypeScript knows the `LdtkNames` of the project there. Save in LDtk, and the running game changes.

```ts
import { Cave } from "./levels/world.ldtk";
```

## Ready actors

`@gwenjs/platformer-2d/actors` has six actors: `Block`, `Platform`, `Enemy`, `Coin` and `RespawnPoint` play a level, and `Door` is for many levels. `@gwenjs/platformer-2d/player` has the `Hero`. Each one is drawn as a box of its size, with `#gwen/visual`: they need a renderer, such as `@gwenjs/renderer-html`.

```ts
import { Block, Coin, Enemy, Platform } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";

usePlatformerLevel(cave, { hero: Hero, block: Block, platform: Platform, enemy: Enemy, coin: Coin });
```

## The art

`usePlatformerLooks`, of `@gwenjs/platformer-2d/looks`, gives a picture to the ready actors of a scene, and loads it before the scene starts. `PlatformerLooks` has one line for each actor. An actor with no look stays a box. A sheet that misses a clip is a type error. An actor of your own takes one of these pictures with `useActorLook`.

```ts
usePlatformerLooks({ hero: sprite(knight), enemy: image(slime), coin: sprite(gold) }); // from "@gwenjs/sprite"
```

`useHeroSubject` says what your own hero does, for the code that draws it: a `LookSubject`, whose `state` is a `HeroState` (`"idle"`, `"run"`, `"jump"`, `"fall"`) or a name of `moves`, in `HeroSubjectOptions`. It comes from how the hero moves, not from the keys: a hero pushed against a wall does not run. A `Look` is the function that draws it. See `docs/guide/give-it-your-art.md`.

```ts
const climb = useLadder(movement);
const subject = useHeroSubject(movement, { w: 20, h: 40, moves: { climb } });
```

## The motion alone

`createPlatformerMotion` is the feel of a platformer hero: run, late jump (`coyoteTime`), early jump (`jumpBuffer`) and short jump (`shortJump`). It takes a `PlatformerIntent` at each step and gives a `PlatformerMotion`, whose `velocity` moves the hero. `PlatformerMotionSettings` are its settings. It needs no physics: a game with its own collisions uses it alone.

```ts
import { createPlatformerMotion } from "@gwenjs/platformer-2d";

const motion = createPlatformerMotion({ run: 300 });
motion.step(1 / 60, { x: 1, jumpPressed: false, jumpHeld: false }, true);
console.log(motion.velocity.x); // 300
```

## Licence

The kit is under [MPL-2.0](LICENSE). What it gives you to start your own game is under [CC0 1.0](template/LICENSES/CC0-1.0.txt): use it for anything, with no condition. That is:

- The game of `template/`, which `gwen init` copies: its code, its pictures, its sounds and its levels.
- The files of `dist/eject/`, which `gwen eject` copies: `Block`, `Coin`, `Door`, `Enemy`, `Hero`, `Platform`, `RespawnPoint` and `ScoreText`.
- The code of the tutorial, in [English](docs/guide/your-first-platformer.md) and in [French](docs/fr/guide/your-first-platformer.md).

All the rest of the package is under MPL-2.0: what these files import from the kit, and the sources of the ready actors in `src/`, too.
