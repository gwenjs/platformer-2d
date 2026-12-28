import { useHook } from "@gwenjs/core";
import { defineSystem, onRender } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";
import { useCameraManager } from "@gwenjs/renderer-core";

declare global {
  interface Window {
    cave?: { hero: { x: number; y: number }; camera: { x: number; y: number }; heard: string[] };
  }
}

/** What the test of the browser reads: the hero, the camera and the events of the kit. */
export const Spy = defineSystem("spy", (hero: PlacedLevel["hero"]) => {
  const physics = usePhysics2D();
  const cameras = useCameraManager();
  const heard: string[] = [];
  useHook("platformer:coin", () => void heard.push("coin"));
  useHook("platformer:stomp", () => void heard.push("stomp"));
  useHook("platformer:hurt", () => void heard.push("hurt"));
  onRender(() => {
    const at = physics.getPosition(hero.entityId);
    const camera = cameras.get("main")?.worldTransform.position;
    if (at !== null && camera !== undefined)
      window.cave = { hero: { x: at.x, y: at.y }, camera: { x: camera.x, y: camera.y }, heard };
  });
});
