import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import { useHeroSubject } from "../hero-subject.js";
import type { HeroProps } from "../level-data.js";
import { usePlatformerMovement } from "../movement.js";
import { usePlayerIntent } from "../player-intent.js";
import { draw, sceneLooks } from "../scene-looks.js";
import { useStomper } from "../stomp.js";

/** A hero of 20 by 40, with the keys of the kit. An enemy that hurts it sends it back to its last respawn point, or to its start. */
export const Hero = /* @__PURE__ */ defineActor("platformer:hero", (props: HeroProps) => {
  const movement = usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  const size = { w: 20, h: 40 };
  useBoxCollider({ ...size, group: Groups.hero });
  useStomper(movement, { onHurt: movement.respawn });
  draw(sceneLooks().hero, useHeroSubject(movement, size), { color: "#2a9d8f" });
});
