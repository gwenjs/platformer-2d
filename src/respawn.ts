import { onDestroy, onDisable } from "#gwen/actor";
import { useEngine } from "#gwen/core";
import type { EntityId } from "@gwenjs/schema";

/** Where a hero comes back. */
export interface Respawn {
  /** Its last respawn point, or the start of its level. Not there yet: its first place. */
  at?: readonly number[] | undefined;
}
const heroes = /* @__PURE__ */ new WeakMap<object, Map<EntityId, Respawn>>();

/** The heroes of the game that is running, each with the place where it comes back. */
export function useRespawns(): Map<EntityId, Respawn> {
  const engine = useEngine();
  const known = heroes.get(engine) ?? new Map<EntityId, Respawn>();
  heroes.set(engine, known);
  return known;
}

/** The place where this hero comes back. Call it in the factory of the hero. */
export function useRespawn(id: EntityId): Respawn {
  const known = useRespawns();
  const respawn: Respawn = {};
  known.set(id, respawn);
  onDisable(() => {
    respawn.at = undefined;
  });
  onDestroy(() => {
    if (known.get(id) === respawn) known.delete(id);
  });
  return respawn;
}
