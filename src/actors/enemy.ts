import { defineActor } from "#gwen/actor";
import type { EnemyProps } from "../level-data.js";

export const Enemy = /* @__PURE__ */ defineActor(
  "platformer:enemy",
  (_props: EnemyProps) => undefined,
);
