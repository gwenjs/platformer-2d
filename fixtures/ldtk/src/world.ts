import { defineWorld } from "@gwenjs/platformer-2d/world";
import * as levels from "./levels/world.ldtk";

export const world = defineWorld({
  start: "Cave",
  levels,
  doors: [{ from: "Cave", at: levels.Cave.places.out, to: "Bottom", place: "gate" }],
});
