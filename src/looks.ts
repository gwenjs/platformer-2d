// The pictures of the ready actors. It loads them: a game that imports it needs a renderer with pictures.
import { onPreload } from "#gwen/scene";
import { preloadImage } from "#gwen/visual";
import { getCurrentScope, GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import { addLooks } from "./scene-looks.js";
import type { PlatformerLooks } from "./scene-looks.js";
export type { PlatformerLooks } from "./scene-looks.js";

/**
 * Gives a picture to the ready actors of a scene, and loads them before it starts. Call it in the
 * scene, before or after `usePlatformerLevel`. An actor with no look stays a box. A second call adds
 * its looks to the first one.
 *
 * @example
 * ```ts
 * usePlatformerLooks({ hero: sprite(knight), enemy: image(slime), coin: sprite(coin) });
 * ```
 */
export function usePlatformerLooks(looks: PlatformerLooks): void {
  const scene = getCurrentScope();
  if (scene?.meta.type !== "scene")
    throw new GwenContextError(GwenContextErrorCodes.OUTSIDE_SCENE_CONTEXT, "usePlatformerLooks");
  // Two looks may share a picture.
  const images = new Map(
    Object.values(looks)
      .flatMap((look: PlatformerLooks[keyof PlatformerLooks]) => look?.images ?? [])
      .map((ref) => [ref.key, ref] as const),
  );
  onPreload(async () => {
    await Promise.all([...images.values()].map((ref) => preloadImage(ref)));
  });
  addLooks(scene, looks);
}
