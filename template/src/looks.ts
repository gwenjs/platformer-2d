import type { PlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { image, sprite } from "@gwenjs/sprite";
import door from "./art/door.png";
import ground from "./art/ground.png";
import plank from "./art/plank.png";
import { coinSheet } from "./sheets/coin";
import { heroSheet } from "./sheets/hero";
import { slimeSheet } from "./sheets/slime";

/** The picture of each actor. An actor that you remove from here is a box of one colour. */
export const looks: PlatformerLooks = {
  hero: sprite(heroSheet),
  enemy: sprite(slimeSheet),
  coin: sprite(coinSheet),
  door: image(door, { pixelated: true }),
  // `repeat` is the size of one tile: a long block has many.
  block: image(ground, { repeat: [40, 40], pixelated: true }),
  platform: image(plank, { repeat: [40, 20], pixelated: true }),
};
