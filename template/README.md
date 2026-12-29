# My platformer

A platformer made with [GWEN](https://github.com/gwenjs/gwen): two levels, a door, a hero, a slime and coins.

## Play

```sh
npm install
npm run dev
```

Then open <http://localhost:3000>. The left and right arrows run. The space bar, or the up arrow, jumps. Jump on a slime to beat it.

## Change it

Save a file while the game runs, and see it at once. Start with `coins` in `src/levels/meadow.ts`.

| File                  | What it holds                                                                      |
| --------------------- | ---------------------------------------------------------------------------------- |
| `src/levels/`         | The levels: where each thing is                                                    |
| `src/world.ts`        | The doors between the levels                                                       |
| `src/looks.ts`        | The picture of each actor. The pictures are in `src/art/`                          |
| `src/sheets/`         | How a picture is cut, and its animations. Change it with a picture of another size |
| `src/sounds.ts`       | The sound of each thing that happens. The sounds are in `src/art/`                 |
| `src/scenes/Level.ts` | Who plays a level, the texts and the camera                                        |

## Test

`npx playwright install chromium` once, then `npm test`. `npm run typecheck`, `npm run lint` and `npm run format` check and tidy the code.

## Licence

All that this template gives you, its code, its pictures, its sounds and its levels, is in the public domain, under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): use it for anything, with no condition and no credit. The text is in `LICENSES/CC0-1.0.txt`.

The game that you make with it is yours: give it the licence that you want.
