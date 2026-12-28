import { defineActor } from "#gwen/actor";
import { draw, sceneLooks } from "../scene-looks.js";
import { useDoor } from "../world/door.js";
import type { DoorProps } from "../world/door.js";

/** A door that is open at all times. */
export const Door = /* @__PURE__ */ defineActor("platformer:door", ({ w, h }: DoorProps) => {
  useDoor({ w, h });
  draw(sceneLooks().door, { w, h, state: "idle", facing: 1 }, { color: "#9c6644" });
});
