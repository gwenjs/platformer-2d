import { emit } from "@gwenjs/core";
import { defineActor, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider, useCharacterController } from "@gwenjs/physics2d";
import { Groups } from "@gwenjs/platformer-2d";
import { keys } from "../keys";

export const Hero = defineActor("hero", () => {
  const id = useEntityId();
  const place = useTransform();
  const body = useCharacterController({ stepHeight: 0 });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  const velocity = { x: 0, y: 0 };
  onUpdate((dt) => {
    velocity.x = keys.right ? 120 : 0;
    if (!body.grounded) velocity.y += 1200 * dt;
    else if (keys.jump) {
      velocity.y = -500;
      emit("platformer:jump", id, "ground");
    } else velocity.y = 0;
    body.move(velocity, dt);
    const { x, y } = place.worldRaw;
    window.hero = { x, y, grounded: body.grounded };
  });
});
