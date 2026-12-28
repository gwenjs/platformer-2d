import { defineActor } from "#gwen/actor";
import { useBox } from "#gwen/visual";
import { useCoin } from "../coin.js";

/** A coin of 30 by 30. */
export const Coin = /* @__PURE__ */ defineActor("platformer:coin", () => {
  useCoin({ w: 30, h: 30 });
  useBox({ w: 30, h: 30, color: "#ffd166", round: true });
});
