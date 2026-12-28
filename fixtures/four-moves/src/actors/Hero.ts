import { useHook } from "@gwenjs/core";
import { defineActor, useTransform } from "@gwenjs/core/actor";
import { onRender } from "@gwenjs/core/system";
import { usePlayer } from "@gwenjs/input";
import { useBoxCollider } from "@gwenjs/physics2d";
import {
  Groups,
  useDash,
  useDoubleJump,
  useLadder,
  usePlatformerMovement,
  useWallSlide,
} from "@gwenjs/platformer-2d";
import type { HeroProps } from "@gwenjs/platformer-2d";
import { usePlayerIntent } from "@gwenjs/platformer-2d/controls";
import { useCameraManager } from "@gwenjs/renderer-core";
import { useBox } from "@gwenjs/renderer-html/visual";
import { Dash } from "../controls";

declare global {
  interface Window {
    /** What the test of the browser reads, after each frame. */
    moves?: {
      x: number;
      y: number;
      grounded: boolean;
      active: string[];
      jumps: string[];
      camera: { x: number; y: number };
    };
  }
}

/** A hero of the game, with the four moves of the kit. */
export const Hero = defineActor("hero", (props: HeroProps) => {
  const input = usePlayer();
  const movement = usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useBox({ w: 20, h: 40, color: "#2a9d8f", order: 1 });
  useDoubleJump(movement);
  const slide = useWallSlide(movement);
  const dash = useDash(movement, { pressed: () => input.action(Dash).isJustTriggered });
  const ladder = useLadder(movement);

  const place = useTransform();
  const cameras = useCameraManager();
  const jumps: string[] = [];
  useHook("platformer:jump", (_hero, kind) => void jumps.push(kind));
  onRender(() => {
    const camera = cameras.get("main")?.worldTransform.position;
    if (camera === undefined) return;
    const { x, y } = place.worldRaw;
    const active = Object.entries({ slide, dash, ladder }).flatMap(([name, move]) =>
      move.active ? [name] : [],
    );
    window.moves = {
      x,
      y,
      grounded: movement.grounded,
      active,
      jumps,
      camera: { x: camera.x, y: camera.y },
    };
  });
});
