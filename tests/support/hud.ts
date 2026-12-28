// What `#gwen/hud` links to in the WASM tests: it keeps each text, and shows nothing.
import { onDestroy } from "#gwen/actor";
import type { HudEntry } from "@gwenjs/schema";

export interface Shown {
  readonly name: string;
  readonly corner: string;
  /** Every text it got, the last one is on the screen. */
  readonly texts: string[];
}
const live = new Set<Shown>();
/** The texts on the screen, in the order they were made. */
export const shown = (): Shown[] => [...live];

export const useHudText: HudEntry["useHudText"] = (name, corner) => {
  const text: Shown = { name, corner, texts: [] };
  live.add(text);
  onDestroy(() => void live.delete(text));
  return { set: (next) => void text.texts.push(next) };
};
