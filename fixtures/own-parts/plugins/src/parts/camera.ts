import { use2DCamera } from "@gwenjs/camera2d";
import { onEnter } from "@gwenjs/core/scene";
import type { PlacedLevel } from "@gwenjs/platformer-2d";

/** The camera of `@gwenjs/camera2d`. Call it in the scene, after the level. */
export function useCamera(hero: PlacedLevel["hero"], bounds: PlacedLevel["bounds"]): void {
  const camera = use2DCamera({ bounds });
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
}
