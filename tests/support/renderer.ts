// What `#gwen/visual` links to in the WASM tests: it keeps each look, and draws nothing.
import { onDestroy, useEntityId, useTransform } from "#gwen/actor";
import type { BoxLook, EntityId } from "@gwenjs/schema";

export interface Drawn {
  readonly id: EntityId;
  /** The centre of the box now, from the pose of its actor. */
  readonly x: number;
  readonly y: number;
  readonly look: BoxLook;
}
const live = new Set<() => Drawn>();
/** What is on the screen, in the order it was made. */
export const drawn = (): Drawn[] => [...live].map((read) => read());

export function useBox(first: BoxLook): { set(change: Partial<BoxLook>): void } {
  const id = useEntityId("useBox");
  const pose = useTransform();
  let look = first;
  const read = (): Drawn => ({ id, x: pose.worldRaw.x, y: pose.worldRaw.y, look });
  live.add(read);
  onDestroy(() => void live.delete(read));
  return { set: (change) => void (look = { ...look, ...change }) };
}
