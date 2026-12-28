import { defineActor } from "#gwen/actor";
import { useBox } from "#gwen/visual";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { HeroProps } from "../level-data.js";
import { usePlatformerMovement } from "../movement.js";
import { usePlayerIntent } from "../player-intent.js";
import { useStomper } from "../stomp.js";

/** A hero of 20 by 40, with the keys of the kit. An enemy that hurts it sends it back to its start. */
export const Hero = /* @__PURE__ */ defineActor("platformer:hero", (props: HeroProps) => {
  const movement = usePlatformerMovement({ ...props, intent: usePlayerIntent() });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  useStomper(movement, { onHurt: () => movement.teleport(...props.at) });
  useBox({ w: 20, h: 40, color: "#2a9d8f" });
});
