// What `#gwen/visual` links to in the WASM tests: it keeps each look, and draws nothing.
import { onDestroy, useEntityId, useTransform } from "#gwen/actor";
import type { BoxLook, EntityId, ImageLook, VisualEntry } from "@gwenjs/schema";

export interface Drawn {
  readonly id: EntityId;
  /** The centre of the box now, from the pose of its actor. */
  readonly x: number;
  readonly y: number;
  readonly look: Partial<BoxLook & ImageLook>;
}
const live = new Set<() => Drawn>();
/** What is on the screen, in the order it was made. */
export const drawn = (): Drawn[] => [...live].map((read) => read());

function draw(first: Drawn["look"]): { set(change: Drawn["look"]): void } {
  const id = useEntityId("draw");
  const pose = useTransform();
  let look = first;
  const read = (): Drawn => ({ id, x: pose.worldRaw.x, y: pose.worldRaw.y, look });
  live.add(read);
  onDestroy(() => void live.delete(read));
  return { set: (change) => void (look = { ...look, ...change }) };
}
export const useBox: VisualEntry["useBox"] = (look) => draw(look);
export const useImage: VisualEntry["useImage"] = (look) => draw(look);

/** The pictures asked for, in order, and how each one loads. */
export const loads = { urls: Array<string>(), load: (): Promise<void> => Promise.resolve() };
export const preloadImage: VisualEntry["preloadImage"] = ({ url }) => {
  loads.urls.push(url);
  return loads.load();
};
