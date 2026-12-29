import { onDestroy } from "@gwenjs/core/actor";
import type { PlatformerIntent } from "@gwenjs/platformer-2d";

/** The keys of the hero, read by the game itself. Call it in the actor of the hero. */
export function useKeys(): () => PlatformerIntent {
  const down = new Set<string>();
  const press = (event: KeyboardEvent) => void down.add(event.code);
  const release = (event: KeyboardEvent) => void down.delete(event.code);
  addEventListener("keydown", press);
  addEventListener("keyup", release);
  onDestroy(() => {
    removeEventListener("keydown", press);
    removeEventListener("keyup", release);
  });
  let held = false;
  return () => {
    const jumpHeld = down.has("KeyW");
    const jumpPressed = jumpHeld && !held;
    held = jumpHeld;
    return { x: Number(down.has("KeyD")) - Number(down.has("KeyA")), jumpPressed, jumpHeld };
  };
}
