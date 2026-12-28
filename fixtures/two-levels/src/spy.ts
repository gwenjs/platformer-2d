import { defineSystem, onRender } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import type { PlacedLevel } from "@gwenjs/platformer-2d";
import { Groups, useScore } from "@gwenjs/platformer-2d";

interface Seen {
  readonly level: string;
  readonly x: number;
  readonly y: number;
  /** How many bodies of the kit there are at all. */
  readonly bodies: number;
  readonly points: number;
}
declare global {
  interface Window {
    seen?: Seen;
  }
}

/** What the test of the browser reads. */
export const Spy = defineSystem(
  "spy",
  ({ hero, level }: { hero: PlacedLevel["hero"]; level: "cave" | "forest" }) => {
    const physics = usePhysics2D();
    const score = useScore();
    onRender(() => {
      const at = physics.getPosition(hero.entityId);
      if (at === null) return;
      const { ground, hero: heroes, pickup } = Groups;
      const all = [ground, heroes, pickup].flatMap((groups) =>
        physics.queryRect(0, 0, 9000, 9000, { groups }),
      );
      window.seen = { level, x: at.x, y: at.y, bodies: new Set(all).size, points: score.points };
    });
  },
);
