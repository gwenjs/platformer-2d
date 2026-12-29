import { defineSystem, onRender } from "@gwenjs/core/system";
import { useScenes } from "@gwenjs/core/scene";
import { useStore } from "@gwenjs/core/store";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";
import { Groups, useScore } from "@gwenjs/platformer-2d";
import { Progress } from "@gwenjs/platformer-2d/world";
import { useCameraManager } from "@gwenjs/renderer-core";

interface Seen {
  readonly level: string;
  readonly x: number;
  readonly y: number;
  /** The x of the view. It stays 0 when no camera moves it. */
  readonly camera: number;
  /** How many bodies of the kit there are at all. */
  readonly bodies: number;
  readonly points: number;
  /** The points that the first `onEnter` of the scene read. */
  readonly entered: number;
}
interface Told {
  readonly level: "cave" | "forest";
  entered(): number;
}
declare global {
  interface Window {
    seen?: Seen;
    game?: { pause(): Promise<unknown>; points(): number };
  }
}

/** What the test of the browser reads. */
export const Spy = defineSystem(
  "spy",
  ({ hero, level, entered }: Pick<PlacedLevel, "hero"> & Told) => {
    const physics = usePhysics2D();
    const cameras = useCameraManager();
    const score = useScore();
    const scenes = useScenes();
    const progress = useStore(Progress);
    window.game = { pause: () => scenes.push("Pause"), points: () => progress.points };
    onRender(() => {
      const at = physics.getPosition(hero.entityId);
      if (at === null) return;
      const { ground, hero: heroes, pickup } = Groups;
      const all = [ground, heroes, pickup].flatMap((groups) =>
        physics.queryRect(0, 0, 9000, 9000, { groups }),
      );
      window.seen = {
        level,
        x: at.x,
        y: at.y,
        camera: cameras.get("main")?.worldTransform.position.x ?? 0,
        bodies: new Set(all).size,
        points: score.points,
        entered: entered(),
      };
    });
  },
);
