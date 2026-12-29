import { useBox } from "#gwen/visual";
import { getCurrentScope, GwenContextError, GwenContextErrorCodes } from "@gwenjs/kit";
import type { BoxLook, IGwenScope, Look, LookSubject } from "@gwenjs/schema";
import type { HeroState } from "./hero-subject.js";

/** The states that each look draws. */
interface LookStates {
  readonly hero: HeroState;
  /** It draws each block on its own, at its size. */
  readonly block: "idle";
  readonly platform: "idle";
  /** It faces the way it goes. */
  readonly enemy: "walk";
  readonly coin: "idle";
  /** The size is the one of each door. */
  readonly door: "idle";
  /** The size is the one of each respawn point. */
  readonly respawn: "idle";
}

/** How each ready actor of a scene is drawn. One that is not here is a box. */
export type PlatformerLooks = { readonly [Name in keyof LookStates]?: Look<LookStates[Name]> };

/** The looks of each scene that has some, by its scope. */
export const LOOKS = /* @__PURE__ */ new WeakMap<IGwenScope, PlatformerLooks>();

/**
 * Draws an actor with the look that its scene gives under this name to `usePlatformerLooks`, or else
 * as a box of the size of the subject. Call it in the factory of an actor: a ready one, or yours.
 *
 * @example
 * ```ts
 * useActorLook("hero", useHeroSubject(movement, size), { color: "#2a9d8f" });
 * ```
 */
export function useActorLook<Name extends keyof PlatformerLooks>(
  name: Name,
  subject: LookSubject<LookStates[Name]>,
  box: Pick<BoxLook, "color" | "round">,
): void {
  const actor = getCurrentScope();
  if (actor?.meta.type !== "actor")
    throw new GwenContextError(GwenContextErrorCodes.OUTSIDE_ACTOR_CONTEXT, "useActorLook");
  const looks: PlatformerLooks = (actor.owner && LOOKS.get(actor.owner)) ?? {};
  const look = looks[name];
  if (look) look(subject);
  else useBox({ w: subject.w, h: subject.h, ...box });
}
