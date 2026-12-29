import { onCleanup } from "@gwenjs/core";
import { useSystem } from "@gwenjs/core/scene";
import { defineSystem, onAfterUpdate, useService } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";

type Hero = PlacedLevel["hero"];
type Bounds = PlacedLevel["bounds"];

/** A camera of the game itself: it writes where it is, and every renderer of GWEN reads it. */
const Follow = defineSystem("follow", (hero: Hero, bounds: Bounds) => {
  const cameras = useService("cameraManager");
  const physics = usePhysics2D();
  const y = bounds.y + bounds.height / 2;
  onAfterUpdate(() => {
    const at = physics.getPosition(hero.entityId);
    if (!at) return;
    cameras.set("main", {
      viewportId: "main",
      active: true,
      priority: 0,
      worldTransform: { position: { x: at.x, y, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
      projection: { type: "orthographic", zoom: 1, near: -1, far: 1 },
    });
  });
  // The next scene has its own view.
  onCleanup(() => cameras.clearFrame());
});

/** Call it in the scene, after the level. */
export const useCamera = (hero: Hero, bounds: Bounds) => useSystem(Follow(hero, bounds));
