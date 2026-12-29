import { useHook } from "@gwenjs/core";
import { defineSystem, onRender } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";
import { Groups } from "@gwenjs/platformer-2d";
import { useCameraManager } from "@gwenjs/renderer-core";

interface Seen {
  readonly level: string;
  readonly hero: readonly [number, number];
  /** The x of the view. It stays 0 when no camera moves it. */
  readonly camera: number;
  /** The x of each enemy, from left to right. */
  readonly enemies: readonly number[];
  /** The coins that the hero took. */
  readonly coins: number;
}
declare global {
  interface Window {
    drawn?: Seen;
  }
}

/** What the test of the browser reads. */
export const Spy = defineSystem(
  "spy",
  ({ hero, level }: { hero: PlacedLevel["hero"]; level: string }) => {
    const physics = usePhysics2D();
    const cameras = useCameraManager();
    let coins = 0;
    useHook("platformer:coin", () => void (coins += 1));
    onRender(() => {
      const at = physics.getPosition(hero.entityId);
      if (at === null) return;
      const enemies = physics
        .queryRect(0, 0, 9000, 9000, { groups: Groups.enemy })
        .flatMap((id) => physics.getPosition(id)?.x ?? [])
        .sort((a, b) => a - b);
      const camera = cameras.get("main")?.worldTransform.position.x ?? 0;
      window.drawn = { level, hero: [at.x, at.y], camera, enemies, coins };
    });
  },
);
