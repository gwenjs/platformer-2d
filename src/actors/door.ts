import { defineActor } from "#gwen/actor";
import type { DoorProps } from "../world/door.js";

/** A door that is open at all times. */
export const Door = /* @__PURE__ */ defineActor(
  "platformer:door",
  (_props: DoorProps) => undefined,
);
