import { defineWorld } from "@gwenjs/platformer-2d/world";
import { cave } from "./levels/cave";
import { meadow } from "./levels/meadow";

/** The levels of the game, and the doors from one to the other. */
export const world = defineWorld({
  start: "meadow",
  levels: { meadow, cave },
  doors: [
    { from: "meadow", at: [1500, 270], to: "cave" },
    { from: "cave", at: [1460, 270], to: "meadow" },
  ],
});
