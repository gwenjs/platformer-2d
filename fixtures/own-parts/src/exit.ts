import { onEnter, onExit, useScenes } from "@gwenjs/core/scene";

/** Escape leaves the level. Call it in the scene. */
export function useExit(): void {
  const scenes = useScenes();
  const leave = ({ code }: KeyboardEvent) => {
    if (code === "Escape") void scenes.replace("Menu");
  };
  onEnter(() => addEventListener("keydown", leave));
  onExit(() => removeEventListener("keydown", leave));
}
