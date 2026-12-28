import { defineActor, useActor, useEntityId } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { Groups } from "../groups.js";
import type { BlockProps } from "../level-data.js";
import { draw, sceneLooks } from "../scene-looks.js";

/** What one box of a block shows, from its centre. It has no body: the block has one for them all. */
const BlockLook = /* @__PURE__ */ defineActor(
  "platformer:block-look",
  (size: { w: number; h: number }) =>
    draw(sceneLooks().block, { ...size, state: "idle", facing: 1 }, { color: "#5c4033" }),
);

/** What does not move: a floor, a wall. One actor plays many boxes. */
export const Block = /* @__PURE__ */ defineActor(
  "platformer:block",
  ({ boxes }: BlockProps) => {
    const parent = { entityId: useEntityId() };
    const looks = useActor(BlockLook);
    for (const box of boxes) {
      useBoxCollider({ ...box, group: Groups.ground });
      looks.spawn({ w: box.w, h: box.h }, { at: [box.offsetX, box.offsetY], parent });
    }
  },
  { deps: [BlockLook] },
);
