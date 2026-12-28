// Many levels, and the doors between them. A game with one level does not need it.
export type { World, WorldDoor, WorldLevel } from "./world/data.js";
export { defineWorld } from "./world/define.js";
export { useDoor, WorldHooks } from "./world/door.js";
export type { DoorOptions, DoorProps } from "./world/door.js";
export { useWorldLevel } from "./world/level.js";
export type { WorldActors } from "./world/level.js";
