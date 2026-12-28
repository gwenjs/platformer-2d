// The pictures of the ready actors. It loads them: a game that imports it needs a renderer with pictures.
import { onPreload } from "#gwen/scene";
import { preloadImage } from "#gwen/visual";
import { getCurrentScope, GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import { LOOKS } from "./scene-looks.js";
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
  const before = scene && LOOKS.get(scene);
  const load = async (): Promise<void> => {
    // One load for all the calls: a look that another one replaces is not drawn.
    if (before || !scene) return;
    const all: PlatformerLooks[keyof PlatformerLooks][] = Object.values(LOOKS.get(scene) ?? {});
    // Two looks may share a picture.
    const images = new Map(
      all.flatMap((look) => look?.images ?? []).map((ref) => [ref.key, ref] as const),
    );
    await Promise.all([...images.values()].map((ref) => preloadImage(ref)));
  };
  try {
    // At each call: it refuses one that comes too late.
    onPreload(load);
  } catch (cause) {
    if (!(cause instanceof GwenContextError)) throw cause;
    const { OUTSIDE_SCENE_CONTEXT } = GwenContextErrorCodes;
    throw new GwenContextError(OUTSIDE_SCENE_CONTEXT, "usePlatformerLooks", { cause });
  }
  if (scene) LOOKS.set(scene, { ...before, ...looks });
}
