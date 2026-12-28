import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { KinematicBodyHandle } from "@gwenjs/physics2d";
import type { LookSubject } from "@gwenjs/schema";
import { Groups } from "../groups.js";
import type { EnemyProps } from "../level-data.js";
import { usePatrol } from "../patrol.js";
import { draw, sceneLooks } from "../scene-looks.js";
import { useStompable } from "../stomp.js";

const size = { w: 40, h: 40 };
/** It faces the way it goes. Before its first step, it has no speed yet. */
const walker = (
  { speed, vertical }: EnemyProps,
  body: KinematicBodyHandle,
): LookSubject<"walk"> => ({
  ...size,
  state: "walk",
  get facing() {
    return !vertical && (body.velocity.x || speed) < 0 ? -1 : 1;
  },
});

/** An enemy of 40 by 40 that goes back and forth, and dies when a hero lands on it. */
export const Enemy = /* @__PURE__ */ defineActor("platformer:enemy", (props: EnemyProps) => {
  const body = usePatrol(props);
  useBoxCollider({ ...size, group: Groups.enemy });
  useStompable();
  draw(sceneLooks().enemy, walker(props, body), { color: "#c1121f" });
});
