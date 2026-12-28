import { onDestroy, onDisable } from "#gwen/actor";
import { useEngine } from "#gwen/core";
import type { EntityId } from "@gwenjs/schema";

/** Where a hero comes back. */
export interface Respawn {
  /** Its last respawn point, or the start of its level. Not there yet: its first place. */
  at?: readonly number[] | undefined;
  /** Puts it there. */
  readonly go: () => void;
}
const heroes = /* @__PURE__ */ new WeakMap<object, Map<EntityId, Respawn>>();

/** Dev only: a save of the file of a hero takes it down, then makes it again with the same id. */
const saved = /* @__PURE__ */ new WeakMap<object, Map<EntityId, Respawn["at"]>>();

/** The heroes of the game that is running, each with the place where it comes back. */
export function useRespawns(): Map<EntityId, Respawn> {
  const engine = useEngine();
  const known = heroes.get(engine) ?? new Map<EntityId, Respawn>();
  heroes.set(engine, known);
  return known;
}

/** The place where this hero comes back, with `go` to put it there. Call it in its factory. */
export function useRespawn(id: EntityId, go: () => void): Respawn {
  const known = useRespawns();
  const respawn: Respawn = { at: __GWEN_DEV__ ? saved.get(known)?.get(id) : undefined, go };
  known.set(id, respawn);
  onDisable(() => {
    respawn.at = undefined;
  });
  onDestroy(() => {
    known.delete(id);
    if (__GWEN_DEV__) {
      const places = saved.get(known) ?? new Map<EntityId, Respawn["at"]>();
      saved.set(known, places.set(id, respawn.at));
    }
    // The game may still ask, from a timer: there is no more hero to put back.
    respawn.at = undefined;
  });
  return respawn;
}
