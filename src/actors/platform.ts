import { defineActor } from "#gwen/actor";
import type { PlatformProps } from "../level-data.js";

export const Platform = /* @__PURE__ */ defineActor(
  "platformer:platform",
  (_props: PlatformProps) => undefined,
);
