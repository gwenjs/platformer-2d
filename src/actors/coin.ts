import { defineActor } from "#gwen/actor";
import { useCoin } from "../coin.js";
import { draw, sceneLooks } from "../scene-looks.js";

/** A coin of 30 by 30. */
export const Coin = /* @__PURE__ */ defineActor("platformer:coin", () => {
  const size = { w: 30, h: 30 };
  useCoin(size);
  draw(sceneLooks().coin, { ...size, state: "idle", facing: 1 }, { color: "#ffd166", round: true });
});
