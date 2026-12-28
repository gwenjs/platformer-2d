import { defineActor } from "#gwen/actor";
import type { HeroProps } from "../level-data.js";

/** The hero of a level, with the keys of the kit. */
export const Hero = /* @__PURE__ */ defineActor("platformer:hero", (_props: HeroProps) => undefined);
