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
  /** The size is the one of each door. */
  readonly door?: Look<"idle">;
  /** The size is the one of each respawn point. */
  readonly respawn?: Look<"idle">;
}

/** The looks of each scene that has some, by its scope. */
export const LOOKS = /* @__PURE__ */ new WeakMap<IGwenScope, PlatformerLooks>();

/** The looks of the scene of this actor. */
export function sceneLooks(): PlatformerLooks {
  const scene = getCurrentScope()?.owner;
  return (scene && LOOKS.get(scene)) ?? {};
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

/** Draws nothing yet. */
export function useActorLook(
  _name: keyof PlatformerLooks,
  _subject: LookSubject,
  _box: Pick<BoxLook, "color" | "round">,
): void {}
