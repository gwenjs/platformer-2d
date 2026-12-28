import { defineActor, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { myKeys } from "../keys";

export const Hero = defineActor("hero", () => {
  const place = useTransform();
  const movement = usePlatformerMovement({ intent: myKeys, run: 120, jump: 500, gravity: 1200 });
  useBoxCollider({ w: 20, h: 40, group: Groups.hero });
  onUpdate(() => {
    const { x, y } = place.worldRaw;
    window.hero = { x, y, grounded: movement.grounded };
  });
});
