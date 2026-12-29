# @gwenjs/platformer-2d

2D platformer kit for GWEN: the rules of the genre, on `@gwenjs/physics2d`. One line of your game brings all of it:

```ts
// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
```

- [Your first platformer](./guide/your-first-platformer.md): start here
- [Getting started](./guide/getting-started.md)
- [Move a hero](./guide/move-a-hero.md)
- [More moves](./guide/more-moves.md): double jump, wall slide, dash, ladder
- [Enemies and coins](./guide/enemies-and-coins.md)
- [Make a level](./guide/make-a-level.md)
- [Many levels](./guide/many-levels.md)
- [Draw levels with LDtk](./guide/draw-levels-with-ldtk.md)
- [Ready actors](./guide/ready-actors.md)
- [Give it your art](./guide/give-it-your-art.md)
- [Use your own](./guide/use-your-own.md): keys, sounds, camera, hero, level format, and how to leave the kit
- [Errors](./api/errors.md)
