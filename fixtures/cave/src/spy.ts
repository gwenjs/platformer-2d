import { useEngine, useHook } from "@gwenjs/core";
import { useScenes } from "@gwenjs/core/scene";
import { defineSystem, onRender, onUpdate } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import { Groups, useScore } from "@gwenjs/platformer-2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";
import { useCameraManager } from "@gwenjs/renderer-core";

declare global {
  interface Window {
    cave?: {
      id: string;
      hero: { x: number; y: number };
      camera: { x: number; y: number };
      heard: string[];
      points: number;
    };
    /** The steps that the game made since the page was loaded. */
    caveSteps?: number;
    caveTools?: {
      /** `true` where a block or a platform is, or a hero. */
      there(group: "ground" | "hero", x: number, y: number): boolean;
      go(scene: "Level" | "Attic" | "Boxes"): void;
      removeHero(): void;
    };
  }
}

/** What the tests of the browser read: the hero, the camera, the events and the score of the kit. */
export const Spy = defineSystem("spy", (hero: PlacedLevel["hero"]) => {
  const engine = useEngine();
  const scenes = useScenes();
  const physics = usePhysics2D();
  const cameras = useCameraManager();
  const score = useScore();
  const heard: string[] = [];
  useHook("platformer:coin", () => void heard.push("coin"));
  useHook("platformer:stomp", () => void heard.push("stomp"));
  useHook("platformer:hurt", () => void heard.push("hurt"));
  useHook("platformer:reload", (id) => void heard.push(id === hero.entityId ? "reload" : "other"));
  window.caveTools = {
    there: (group, x, y) => physics.pointQuery(x, y, { groups: Groups[group] }).length > 0,
    go: (scene) => void scenes.replace(scene),
    removeHero: () => engine.destroyEntity(hero.entityId),
  };
  onUpdate(() => {
    window.caveSteps = (window.caveSteps ?? 0) + 1;
  });
  onRender(() => {
    if (!physics.hasBody(hero.entityId)) return;
    const at = physics.getPosition(hero.entityId);
    const camera = cameras.get("main")?.worldTransform.position;
    if (at !== null && camera !== undefined)
      window.cave = {
        id: String(hero.entityId),
        hero: { x: at.x, y: at.y },
        camera: { x: camera.x, y: camera.y },
        heard,
        points: score.points,
      };
  });
});
