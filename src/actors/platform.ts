import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { PlatformProps } from "../level-data.js";
import { usePatrol } from "../patrol.js";
import { useActorLook } from "../scene-looks.js";

/** A platform that moves and carries the hero, who jumps through it from below. */
export const Platform = /* @__PURE__ */ defineActor(
  "platformer:platform",
  (props: PlatformProps) => {
    const { w, h } = props;
    usePatrol(props);
    useBoxCollider({ w, h, oneWay: true, group: Groups.ground });
    useActorLook("platform", { w, h, state: "idle", facing: 1 }, { color: "#e76f51" });
  },
);
