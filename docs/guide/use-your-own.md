# Use your own

The rules of the kit play no sound. They send [events](./getting-started.md#events), and your game chooses the package that answers.

## Sounds

`usePlatformerSounds` plays a sound for each thing that happens. Call it in your scene:

```ts
import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel, usePlatformerSounds } from "@gwenjs/platformer-2d";
import { Block, Coin } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { cave } from "../levels/cave";

// The files are in `public/`.
const jump = new Audio("/jump.wav");
const coin = new Audio("/coin.wav");

export const Level = defineScene("Level", () => {
  usePlatformerSounds({ jump, coin });
  usePlatformerLevel(cave, { hero: Hero, block: Block, coin: Coin });
});
```

It takes anything with a `play()`: `Playable` is its type. The `Audio` of the browser is one, and it needs no package. So are a sound of `@gwenjs/audio`, a `Howl` of Howler, and an object of your own.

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
- For a sound that depends on what happened, such as a double jump, listen to the event: `useHook("platformer:jump", (_hero, kind) => { if (kind === "air") flap.play(); })`.
