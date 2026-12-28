import { defineWorld } from "@gwenjs/platformer-2d/world";
import { cave } from "./levels/cave";
import { forest } from "./levels/forest";

export const world = defineWorld({
  start: "cave",
  levels: { cave, forest },
  doors: [{ from: "cave", at: [200, 270], to: "forest", place: "gate" }],
});
