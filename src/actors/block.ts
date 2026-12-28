import { defineActor } from "#gwen/actor";
import type { BlockProps } from "../level-data.js";

export const Block = /* @__PURE__ */ defineActor(
  "platformer:block",
  (_props: BlockProps) => undefined,
);
