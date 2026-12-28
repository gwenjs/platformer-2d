import { defineActor } from "#gwen/actor";
import { useCoin } from "../coin.js";

/** A coin of 30 by 30. */
export const Coin = /* @__PURE__ */ defineActor("platformer:coin", () => {
  useCoin({ w: 30, h: 30 });
});
