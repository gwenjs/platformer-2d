import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** The controls of the game, written by hand. */
const down = new Set<string>();
addEventListener("keydown", (event) => down.add(event.code));
addEventListener("keyup", (event) => down.delete(event.code));

let held = false;
export function myKeys(): PlatformerIntent {
  const jump = down.has("KeyW");
  const jumpPressed = jump && !held;
  held = jump;
  return { x: Number(down.has("KeyD")) - Number(down.has("KeyA")), jumpPressed, jumpHeld: jump };
}
