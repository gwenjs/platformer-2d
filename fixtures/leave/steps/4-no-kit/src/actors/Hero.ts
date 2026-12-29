import { useBox } from "#gwen/visual";
import { defineActor } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { usePlayer } from "@gwenjs/input";
import { useBoxCollider, useCharacterController } from "@gwenjs/physics2d";
import { Jump, Move } from "../controls";

export const Hero = defineActor("hero", () => {
  const size = { w: 20, h: 40 };
  const player = usePlayer();
  const body = useCharacterController({ stepHeight: 0 });
  const velocity = { x: 0, y: 0 };
  useBoxCollider(size);
  useBox({ ...size, color: "#8338ec" });
  onUpdate((dt) => {
    velocity.x = player.action(Move).value * 120;
    if (body.grounded) velocity.y = player.action(Jump).isJustTriggered ? -500 : 0;
    velocity.y += 1200 * dt;
    body.move(velocity, dt);
  });
});
