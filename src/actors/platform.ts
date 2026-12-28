import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { PlatformProps } from "../level-data.js";
import { usePatrol } from "../patrol.js";

/** A platform that moves and carries the hero, who jumps through it from below. */
export const Platform = /* @__PURE__ */ defineActor(
  "platformer:platform",
  (props: PlatformProps) => {
    usePatrol(props);
    useBoxCollider({ w: props.w, h: props.h, oneWay: true, group: Groups.ground });
  },
);
