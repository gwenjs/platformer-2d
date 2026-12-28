import { useBox } from "#gwen/visual";
import { getCurrentScope } from "@gwenjs/kit";
import type { BoxLook, IGwenScope, Look, LookSubject } from "@gwenjs/schema";
import type { HeroState } from "./hero-subject.js";

/** How each ready actor of a scene is drawn. One that is not here is a box. */
export interface PlatformerLooks {
  readonly hero?: Look<HeroState>;
  /** It draws each block on its own, at its size. */
  readonly block?: Look<"idle">;
  readonly platform?: Look<"idle">;
  /** It faces the way it goes. */
  readonly enemy?: Look<"walk">;
  readonly coin?: Look<"idle">;
}

const known = /* @__PURE__ */ new WeakMap<IGwenScope, PlatformerLooks>();

/** Adds looks to a scene, over the ones that it has. */
export function addLooks(scene: IGwenScope, looks: PlatformerLooks): void {
  known.set(scene, { ...known.get(scene), ...looks });
}

/** The looks of the scene of this actor. */
export function sceneLooks(): PlatformerLooks {
  const scene = getCurrentScope()?.owner;
  return (scene && known.get(scene)) ?? {};
}

/** Draws a ready actor: with its look, or else as a box of its size. */
export function draw<State extends string>(
  look: Look<State> | undefined,
  subject: LookSubject<State>,
  box: Pick<BoxLook, "color" | "round">,
): void {
  if (look) look(subject);
  else useBox({ w: subject.w, h: subject.h, ...box });
}
