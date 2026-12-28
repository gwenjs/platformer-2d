import { defineActor } from "#gwen/actor";
import { useBox } from "#gwen/visual";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { EnemyProps } from "../level-data.js";
import { usePatrol } from "../patrol.js";
import { useStompable } from "../stomp.js";

/** An enemy of 40 by 40 that goes back and forth, and dies when a hero lands on it. */
export const Enemy = /* @__PURE__ */ defineActor("platformer:enemy", (props: EnemyProps) => {
  usePatrol(props);
  useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
  useStompable();
  useBox({ w: 40, h: 40, color: "#c1121f" });
});
