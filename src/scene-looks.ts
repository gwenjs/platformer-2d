import { getCurrentScope } from "@gwenjs/kit";
import type { IGwenScope, Look } from "@gwenjs/schema";
import type { HeroState } from "./hero-subject.js";

/** How each ready actor of a scene is drawn. One that is not here stays a box. */
export interface PlatformerLooks {
  readonly hero?: Look<HeroState>;
  readonly block?: Look<"idle">;
  readonly platform?: Look<"idle">;
  readonly enemy?: Look<"walk">;
  readonly coin?: Look<"idle">;
}

const known = /* @__PURE__ */ new WeakMap<IGwenScope, PlatformerLooks>();

/** Adds the looks of the scene whose factory runs. */
export function addLooks(_looks: PlatformerLooks): void {}

/** The looks of the scene of this actor. */
export function sceneLooks(): PlatformerLooks {
  const scene = getCurrentScope()?.owner;
  return (scene && known.get(scene)) ?? {};
}
