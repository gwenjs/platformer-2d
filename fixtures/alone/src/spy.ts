import { useTransform } from "@gwenjs/core/actor";
import { onEnter, useScenes } from "@gwenjs/core/scene";
import { onUpdate } from "@gwenjs/core/system";

type Scene = "Demo" | "Level" | "Movement" | "Patrol" | "Score";
declare global {
  interface Window {
    /** Where each actor was, one place a step, since its scene started. */
    paths?: Record<string, [x: number, y: number][]>;
    points?: number;
    scene?: Scene;
    go?(scene: Scene): void;
  }
}

/** What the tests read of a scene. */
export function useSpy(scene: Scene): void {
  const scenes = useScenes();
  onEnter(() => {
    window.scene = scene;
    window.go = (next) => void scenes.replace(next);
  });
}
/** What the tests read of an actor. The next one with this name starts its path again. */
export function usePath(name: string): void {
  const { worldRaw } = useTransform();
  const path: [number, number][] = [];
  window.paths = { ...window.paths, [name]: path };
  onUpdate(() => void path.push([worldRaw.x, worldRaw.y]));
}
