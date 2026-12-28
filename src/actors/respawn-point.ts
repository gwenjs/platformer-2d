import { defineActor } from "#gwen/actor";
import { draw, sceneLooks } from "../scene-looks.js";
import { useRespawnPoint } from "../respawn-point.js";
import type { RespawnPointProps } from "../level-data.js";

/** A place where the hero comes back, once it touched it. */
export const RespawnPoint = /* @__PURE__ */ defineActor(
  "platformer:respawn-point",
  (size: RespawnPointProps) => {
    useRespawnPoint(size);
    draw(sceneLooks().respawn, { ...size, state: "idle", facing: 1 }, { color: "#90be6d" });
  },
);
